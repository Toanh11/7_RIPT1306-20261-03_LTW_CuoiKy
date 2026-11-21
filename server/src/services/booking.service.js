import mongoose from "mongoose";
import BookingRepository from "../repositories/booking.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import ComboRepository from "../repositories/combo.repository.js";
import VoucherRepository from "../repositories/voucher.repository.js";
import AppError from "../utils/AppError.js";
import { calculateDiscount, calculateTotals } from "../utils/pricing.js";

/* ---------------- Helpers ---------------- */

const getPendingBookingOrThrow = async ({ bookingId, userId, session }) => {
    const booking = await BookingRepository.findPendingBooking({ bookingId, userId, session });
    if (!booking) throw new AppError("Booking không hợp lệ", 404);
    return booking;
};

// Ghế phải còn được giữ thì mới cho chỉnh combo / voucher
const assertSeatsStillHeld = async ({ bookingId, userId, session }) => {
    const held = await ShowtimeSeatRepository.countHeldSeatsByBooking({ bookingId, userId, session });
    if (held === 0) throw new AppError("Ghế đã hết hạn giữ, vui lòng chọn lại", 409);
};

// Kiểm tra voucher dùng được không, ném lỗi nếu không
const assertVoucherUsable = async ({ voucher, userId, subtotal, session }) => {
    const now = new Date();

    if (!voucher || !voucher.isActive || voucher.startDate > now || voucher.endDate < now) {
        throw new AppError("Voucher không hợp lệ hoặc đã hết hạn", 400);
    }
    if (voucher.usedCount >= voucher.usageLimit) {
        throw new AppError("Voucher đã hết lượt sử dụng", 409);
    }
    if (subtotal < voucher.minOrderAmount) {
        throw new AppError(`Đơn hàng tối thiểu ${voucher.minOrderAmount} để dùng voucher này`, 400);
    }
    const used = await VoucherRepository.hasUserUsed({ voucherId: voucher._id, userId, session });
    if (used) throw new AppError("Bạn đã sử dụng voucher này rồi", 409);
};

// Tạo danh sách combo từ DB, không tin giá client gửi
const buildComboLines = async (items, session) => {
    if (!Array.isArray(items)) throw new AppError("Danh sách combo không hợp lệ", 400);

    const ids = items.map((i) => String(i.comboId));
    if (new Set(ids).size !== ids.length) {
        throw new AppError("Combo bị trùng trong danh sách", 400);
    }
    for (const i of items) {
        if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 20) {
            throw new AppError("Số lượng combo không hợp lệ", 400);
        }
    }
    if (items.length === 0) return [];

    const combos = await ComboRepository.findActiveByIds(ids, session);
    if (combos.length !== ids.length) {
        throw new AppError("Một số combo không tồn tại hoặc đã ngừng bán", 404);
    }

    const byId = new Map(combos.map((c) => [c._id.toString(), c]));
    return items.map((i) => {
        const c = byId.get(String(i.comboId));
        return { combo_id: c._id, name: c.name, price: c.price, quantity: i.quantity };
    });
};

// 1. Giữ ghế 

const holdSeats = async ({ userId, showtimeId, seatIds }) => {
    const uniqueSeatIds = [...new Set(seatIds.map((id) => id.toString()))];

    if (uniqueSeatIds.length === 0 || uniqueSeatIds.length !== seatIds.length) {
        throw new AppError("Danh sách ghế không hợp lệ", 400);
    }

    const session = await mongoose.startSession();
    let booking;

    try {
        await session.withTransaction(async () => {
            const seats = await ShowtimeSeatRepository.findSeatsForHold({
                showtimeId,
                seatIds: uniqueSeatIds,
                session,
            });

            if (seats.length !== uniqueSeatIds.length) {
                throw new AppError("Một số ghế không tồn tại", 404);
            }

            const ticketAmount = seats.reduce((total, seat) => total + seat.price, 0);

            const newBooking = await BookingRepository.createBooking(
                {
                    user_id: userId,
                    showtime_id: showtimeId,
                    ticket_amount: ticketAmount,
                    combos: [],
                    combo_amount: 0,
                    voucher_id: null,
                    voucher_code: null,
                    discount_amount: 0,
                    total_amount: ticketAmount,
                    status: "PENDING",
                },
                session
            );

            const result = await ShowtimeSeatRepository.lockSeats({
                showtimeId,
                seatIds: uniqueSeatIds,
                userId,
                bookingId: newBooking._id,
                session,
            });

            if (result.modifiedCount !== uniqueSeatIds.length) {
                throw new AppError("Một hoặc nhiều ghế đã được người khác giữ", 409);
            }

            booking = newBooking;
        });

        return { booking, message: "Giữ ghế thành công" };
    } finally {
        await session.endSession();
    }
};

// 2. Chọn combo 
const setCombos = async ({ bookingId, userId, items }) => {
    const session = await mongoose.startSession();
    let updated;
    let voucherRemoved = false;

    try {
        await session.withTransaction(async () => {
            voucherRemoved = false;

            const booking = await getPendingBookingOrThrow({ bookingId, userId, session });
            await assertSeatsStillHeld({ bookingId, userId, session });

            const lines = await buildComboLines(items, session);
            const comboAmount = lines.reduce((sum, c) => sum + c.price * c.quantity, 0);
            const subtotal = booking.ticket_amount + comboAmount;

            // Nếu đã có voucher thì tính lại, không còn hợp lệ thì gỡ
            let voucherFields = {
                voucher_id: booking.voucher_id,
                voucher_code: booking.voucher_code,
            };
            let discountAmount = 0;

            if (booking.voucher_id) {
                try {
                    const voucher = await VoucherRepository.findById(booking.voucher_id, session);
                    await assertVoucherUsable({ voucher, userId, subtotal, session });
                    discountAmount = calculateDiscount(voucher, subtotal);
                } catch (err) {
                    if (!(err instanceof AppError)) throw err;
                    voucherFields = { voucher_id: null, voucher_code: null };
                    voucherRemoved = true;
                }
            }

            updated = await BookingRepository.updatePricing({
                bookingId,
                userId,
                fields: {
                    combos: lines,
                    ...voucherFields,
                    ...calculateTotals({
                        ticketAmount: booking.ticket_amount,
                        comboAmount,
                        discountAmount,
                    }),
                },
                session,
            });

            if (!updated) throw new AppError("Không thể cập nhật combo", 409);
        });

        return {
            success: true,
            message: voucherRemoved
                ? "Cập nhật combo thành công, voucher không còn đủ điều kiện nên đã được gỡ"
                : "Cập nhật combo thành công",
            data: updated,
        };
    } finally {
        await session.endSession();
    }
};

// 3. Áp / gỡ voucher 

const applyVoucher = async ({ bookingId, userId, code }) => {
    if (!code || typeof code !== "string") {
        throw new AppError("Vui lòng nhập mã voucher", 400);
    }

    const session = await mongoose.startSession();
    let updated;

    try {
        await session.withTransaction(async () => {
            const booking = await getPendingBookingOrThrow({ bookingId, userId, session });
            await assertSeatsStillHeld({ bookingId, userId, session });

            const subtotal = booking.ticket_amount + booking.combo_amount;
            const voucher = await VoucherRepository.findByCode(code, session);

            await assertVoucherUsable({ voucher, userId, subtotal, session });

            const discountAmount = calculateDiscount(voucher, subtotal);

            updated = await BookingRepository.updatePricing({
                bookingId,
                userId,
                fields: {
                    voucher_id: voucher._id,
                    voucher_code: voucher.code,
                    ...calculateTotals({
                        ticketAmount: booking.ticket_amount,
                        comboAmount: booking.combo_amount,
                        discountAmount,
                    }),
                },
                session,
            });

            if (!updated) throw new AppError("Không thể áp voucher", 409);
        });

        return { success: true, message: "Áp voucher thành công", data: updated };
    } finally {
        await session.endSession();
    }
};

const removeVoucher = async ({ bookingId, userId }) => {
    const session = await mongoose.startSession();
    let updated;

    try {
        await session.withTransaction(async () => {
            const booking = await getPendingBookingOrThrow({ bookingId, userId, session });

            updated = await BookingRepository.updatePricing({
                bookingId,
                userId,
                fields: {
                    voucher_id: null,
                    voucher_code: null,
                    ...calculateTotals({
                        ticketAmount: booking.ticket_amount,
                        comboAmount: booking.combo_amount,
                        discountAmount: 0,
                    }),
                },
                session,
            });

            if (!updated) throw new AppError("Không thể gỡ voucher", 409);
        });

        return { success: true, message: "Đã gỡ voucher", data: updated };
    } finally {
        await session.endSession();
    }
};

// 4. Xác nhận 

const confirmBooking = async ({ bookingId, userId }) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const booking = await getPendingBookingOrThrow({ bookingId, userId, session });

            const expectedCount = await ShowtimeSeatRepository.countSeatsByBooking(bookingId, session);
            if (expectedCount === 0) throw new AppError("Booking không có ghế", 400);

            const seatResult = await ShowtimeSeatRepository.confirmSeats({ bookingId, userId, session });
            if (seatResult.modifiedCount !== expectedCount) {
                throw new AppError("Ghế đã hết hạn hoặc không còn hợp lệ", 409);
            }

            // Chốt voucher: kiểm tra lại, tăng lượt dùng và ghi lịch sử
            let discountAmount = 0;

            if (booking.voucher_id) {
                const subtotal = booking.ticket_amount + booking.combo_amount;
                const voucher = await VoucherRepository.findById(booking.voucher_id, session);

                await assertVoucherUsable({ voucher, userId, subtotal, session });

                const consumed = await VoucherRepository.incrementUsage(voucher._id, session);
                if (!consumed) throw new AppError("Voucher đã hết lượt sử dụng", 409);

                try {
                    await VoucherRepository.createUsage({
                        voucherId: voucher._id,
                        userId,
                        bookingId,
                        session,
                    });
                } 
                catch (err) {
                    // unique index (voucherId, userId)
                    if (err?.code === 11000) {
                        throw new AppError("Bạn đã sử dụng voucher này rồi", 409);
                    }
                    throw err;
                }

                discountAmount = calculateDiscount(voucher, subtotal);
            }

            const updated = await BookingRepository.confirmBooking(
                bookingId,
                calculateTotals({
                    ticketAmount: booking.ticket_amount,
                    comboAmount: booking.combo_amount,
                    discountAmount,
                }),
                session
            );

            if (updated.modifiedCount !== 1) {
                throw new AppError("Không thể xác nhận booking", 409);
            }
        });

        return { success: true, message: "Xác nhận booking thành công" };
    } finally {
        await session.endSession();
    }
};

// 5. Hủy 
const cancelBooking = async ({ bookingId, userId }) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            await getPendingBookingOrThrow({ bookingId, userId, session });
            await ShowtimeSeatRepository.releaseSeats(bookingId, session);

            const result = await BookingRepository.cancelBooking(bookingId, session);
            if (result.modifiedCount !== 1) {
                throw new AppError("Không thể hủy booking", 409);
            }
        });

        return { success: true, message: "Hủy booking thành công" };
    } 
    finally {
        await session.endSession();
    }
};

const BookingService = {
    holdSeats,
    setCombos,
    applyVoucher,
    removeVoucher,
    confirmBooking,
    cancelBooking,
};

export default BookingService;