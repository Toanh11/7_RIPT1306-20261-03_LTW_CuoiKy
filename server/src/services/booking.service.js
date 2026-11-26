import mongoose from "mongoose";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import VoucherService from "./voucher.service.js";import BookingRepository from "../repositories/booking.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import ComboRepository from "../repositories/combo.repository.js";
import VoucherRepository from "../repositories/voucher.repository.js";
import VoucherUsageRepository from "../repositories/voucherUsage.repository.js";
import TicketRepository from "../repositories/ticket.repository.js";
import AppError from "../utils/AppError.js";
import { calculateDiscount, calculateTotals } from "../utils/pricing.js";
import {
    CANCEL_BEFORE_SHOWTIME_MS,
    MAX_PENDING_BOOKINGS,
    MAX_SEATS_PER_BOOKING,
    SEAT_HOLD_DURATION_MS,
} from "../config/booking.js";
import { emitSeatRefs } from "../config/socket.js";

// Chỉ để hiển thị cho client, suy ra từ CANCEL_BEFORE_SHOWTIME_MS
const CANCEL_CUTOFF_HOURS = CANCEL_BEFORE_SHOWTIME_MS / (60 * 60 * 1000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(?:0|\+84|84)\d{9}$/;

/* ---------------- Helpers ---------------- */

// Chặt hơn isValidObjectId (không nhận chuỗi 12 ký tự bất kỳ hoặc số)
const isId = (value) => mongoose.isObjectIdOrHexString(value);

const isHoldable = (seat, now) =>
    seat.status === "AVAILABLE" || (seat.status === "LOCKED" && seat.lockedUntil <= now);

const throwSeatConflict = (seats) => {
    const names = seats.map((s) => s.seatNumber).join(", ");
    const err = new AppError(`Ghế ${names} đã có người đặt, vui lòng chọn ghế khác`, 409);
    err.conflictSeats = seats.map((s) => ({ seatId: String(s.seatId), seatNumber: s.seatNumber }));
    throw err;
};

const getPendingBookingOrThrow = async ({ bookingId, userId, session }) => {
    if (!isId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }
    const booking = await BookingRepository.findBookingForUser({ bookingId, userId, session });
    if (!booking) throw new AppError("Không tìm thấy booking", 404);

    if (booking.status !== "PENDING") {
        throw new AppError(
            booking.status === "CONFIRMED"
                ? "Booking đã được xác nhận"
                : "Booking đã bị hủy hoặc hết thời gian giữ ghế",
            409
        );
    }
    return booking;
};

// Ghế phải còn được giữ thì mới cho chỉnh combo / voucher
const assertSeatsStillHeld = async ({ bookingId, userId, session }) => {
    const held = await ShowtimeSeatRepository.countHeldSeatsByBooking({ bookingId, userId, session });
    if (held === 0) throw new AppError("Ghế đã hết hạn giữ, vui lòng chọn lại", 409);
};

// Tạo danh sách combo (snapshot) từ DB, không tin giá client gửi
const buildComboLines = async (items, session) => {
    if (!Array.isArray(items)) throw new AppError("Danh sách combo không hợp lệ", 400);
    if (items.some((i) => !i || typeof i !== "object")) {
        throw new AppError("Combo không hợp lệ", 400);
    }

    const ids = items.map((i) => String(i.comboId));
    if (!ids.every(isId)) {
        throw new AppError("Combo không hợp lệ", 400);
    }
    if (new Set(ids.map((id) => id.toLowerCase())).size !== ids.length) {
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
        const c = byId.get(String(i.comboId).toLowerCase());
        return { comboId: c._id, name: c.name, price: c.price, quantity: i.quantity };
    });
};

/* ---------------- 1. Giữ ghế ---------------- */
// Mỗi user chỉ có một lượt giữ ghế đang hoạt động cho mỗi suất chiếu:
// chọn lại ghế sẽ thay thế lượt giữ cũ (back từ trang combo, F5, mở 2 tab...).

const holdSeats = async ({ userId, showtimeId, seatIds }) => {
    if (
        !isId(showtimeId) ||
        !Array.isArray(seatIds) ||
        !seatIds.every((id) => typeof id === "string" && isId(id))
    ) {
        throw new AppError("Dữ liệu không hợp lệ", 400);
    }

    const uniqueSeatIds = [...new Set(seatIds.map((id) => id.toLowerCase()))];
    if (uniqueSeatIds.length === 0 || uniqueSeatIds.length !== seatIds.length) {
        throw new AppError("Danh sách ghế không hợp lệ", 400);
    }
    if (uniqueSeatIds.length > MAX_SEATS_PER_BOOKING) {
        throw new AppError(`Chỉ được chọn tối đa ${MAX_SEATS_PER_BOOKING} ghế`, 400);
    }

    const session = await mongoose.startSession();
    let booking;
    let heldSeats = [];
    let releasedRefs = [];

    try {
        await session.withTransaction(async () => {
            // withTransaction có thể chạy lại callback, nên reset trạng thái mỗi lần
            heldSeats = [];
            releasedRefs = [];

            const showtime = await ShowtimeRepository.findOpenById(showtimeId, session);
            if (!showtime) {
                throw new AppError("Suất chiếu không tồn tại hoặc đã đóng bán", 404);
            }

            const since = new Date(Date.now() - SEAT_HOLD_DURATION_MS);

            // Thay thế lượt giữ cũ của chính user ở suất chiếu này
            const ownPendings = await BookingRepository.findActivePendingByUserAndShowtime({
                userId,
                showtimeId,
                since,
                session,
            });
            for (const old of ownPendings) {
                const refs = await ShowtimeSeatRepository.findSeatRefsByBooking(old._id, session);
                await ShowtimeSeatRepository.releaseSeats(old._id, session);
                const cancelled = await BookingRepository.cancelPendingBooking({
                    bookingId: old._id,
                    userId,
                    session,
                });
                if (cancelled.modifiedCount !== 1) {
                    throw new AppError("Không thể thay thế lượt giữ ghế cũ, vui lòng thử lại", 409);
                }
                releasedRefs.push(...refs);
            }

            const pending = await BookingRepository.countActivePending({
                userId,
                since,
                session,
            });
            if (pending >= MAX_PENDING_BOOKINGS) {
                throw new AppError(
                    "Bạn đang có đơn chưa hoàn tất, hãy hoàn tất hoặc hủy trước khi đặt thêm",
                    409
                );
            }

            const seats = await ShowtimeSeatRepository.findSeatsForHold({
                showtimeId,
                seatIds: uniqueSeatIds,
                session,
            });
            if (seats.length !== uniqueSeatIds.length) {
                throw new AppError("Một số ghế không tồn tại", 404);
            }

            // Kiểm tra sớm (trường hợp phổ biến): báo rõ ghế nào đã bị lấy, chưa tạo booking
            const now = new Date();
            const taken = seats.filter((seat) => !isHoldable(seat, now));
            if (taken.length > 0) throwSeatConflict(taken);

            const ticketAmount = seats.reduce((total, seat) => total + seat.price, 0);

            const newBooking = await BookingRepository.createBooking(
                {
                    userId,
                    showtimeId,
                    ticketAmount,
                    combos: [],
                    comboAmount: 0,
                    voucherId: null,
                    voucherCode: null,
                    discountAmount: 0,
                    totalAmount: ticketAmount,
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
                // Race: người khác lấy ghế giữa lúc kiểm tra và lúc khóa
                const conflict = await ShowtimeSeatRepository.findConflictSeats({
                    showtimeId,
                    seatIds: uniqueSeatIds,
                    bookingId: newBooking._id,
                    session,
                });
                throwSeatConflict(conflict.length ? conflict : seats);
            }

            booking = newBooking;
            heldSeats = seats;
        });

        // Emit SAU khi transaction commit
        const heldIds = new Set(heldSeats.map((s) => String(s.seatId)));
        const freed = releasedRefs.filter((r) => !heldIds.has(String(r.seatId)));
        if (freed.length > 0) emitSeatRefs(freed, "AVAILABLE");
        emitSeatRefs(heldSeats, "LOCKED");

        return {
            booking,
            hold_expires_at: new Date(booking.createdAt.getTime() + SEAT_HOLD_DURATION_MS),
            message: "Giữ ghế thành công",
        };
    } finally {
        await session.endSession();
    }
};

/* ---------------- 2. Chọn combo ---------------- */
// items: [{ comboId, quantity }]  (gửi mảng rỗng để xóa hết combo)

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
            const subtotal = booking.ticketAmount + comboAmount;

            // Nếu đã có voucher thì tính lại, không còn hợp lệ thì gỡ
            let voucherFields = {
                voucherId: booking.voucherId,
                voucherCode: booking.voucherCode,
            };
            let discountAmount = 0;

            if (booking.voucherId) {
                try {
                    const voucher = await VoucherRepository.findById(booking.voucherId, session);
                    await VoucherService.assertUsable({ voucher, userId, subtotal, session });
                    discountAmount = calculateDiscount(voucher, subtotal);
                } catch (err) {
                    if (!(err instanceof AppError)) throw err;
                    voucherFields = { voucherId: null, voucherCode: null };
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
                        ticketAmount: booking.ticketAmount,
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

/* ---------------- 3. Áp / gỡ voucher ---------------- */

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

            const subtotal = booking.ticketAmount + booking.comboAmount;
            const voucher = await VoucherRepository.findByCode(code, session);

            await VoucherService.assertUsable({ voucher, userId, subtotal, session });

            const discountAmount = calculateDiscount(voucher, subtotal);

            updated = await BookingRepository.updatePricing({
                bookingId,
                userId,
                fields: {
                    voucherId: voucher._id,
                    voucherCode: voucher.code,
                    ...calculateTotals({
                        ticketAmount: booking.ticketAmount,
                        comboAmount: booking.comboAmount,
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
                    voucherId: null,
                    voucherCode: null,
                    ...calculateTotals({
                        ticketAmount: booking.ticketAmount,
                        comboAmount: booking.comboAmount,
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

/* ---------------- 4. Xác nhận ---------------- */
// Tạo n vé (n = số ghế) cùng 1 booking, trong cùng transaction với chốt ghế và voucher.
// Idempotent: gọi lại khi booking đã CONFIRMED thì trả thành công, không tạo vé lần nữa.

// Kiểm tra và chuẩn hóa thông tin nhận vé; không tin dữ liệu client
const parseRecipient = (input) => {
    const name = typeof input?.customerName === "string"
        ? input.customerName.trim().replace(/\s+/g, " ")
        : "";
    const contact = typeof input?.customerContact === "string" ? input.customerContact.trim() : "";

    if (name.length < 2 || name.length > 100) {
        throw new AppError("Vui lòng nhập họ và tên (2–100 ký tự)", 400);
    }
    if (contact.length <= 120 && EMAIL_RE.test(contact)) {
        return { customerName: name, customerContact: contact.toLowerCase() };
    }
    const phone = contact.replace(/[\s.-]/g, "");
    if (PHONE_RE.test(phone)) return { customerName: name, customerContact: phone };

    throw new AppError("Số điện thoại hoặc email không hợp lệ", 400);
};

const confirmBooking = async ({ bookingId, userId, recipient }) => {
    const info = parseRecipient(recipient); // lỗi thì trả 400 ngay, chưa đụng tới DB
    if (!isId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }

    const session = await mongoose.startSession();
    let bookedSeats = [];
    let alreadyConfirmed = false;

    try {
        await session.withTransaction(async () => {
            bookedSeats = [];
            alreadyConfirmed = false;

            const booking = await BookingRepository.findBookingForUser({ bookingId, userId, session });
            if (!booking) throw new AppError("Không tìm thấy booking", 404);

            if (booking.status === "CONFIRMED") {
                alreadyConfirmed = true;
                return;
            }
            if (booking.status !== "PENDING") {
                throw new AppError("Booking đã bị hủy hoặc hết thời gian giữ ghế", 409);
            }

            const expectedCount = await ShowtimeSeatRepository.countSeatsByBooking(bookingId, session);
            if (expectedCount === 0) throw new AppError("Booking không có ghế", 400);

            const seatResult = await ShowtimeSeatRepository.confirmSeats({ bookingId, userId, session });
            if (seatResult.modifiedCount !== expectedCount) {
                throw new AppError("Ghế đã hết hạn hoặc không còn hợp lệ", 409);
            }

            // Chốt voucher: kiểm tra lại, tăng lượt dùng và ghi lịch sử
            let discountAmount = 0;

            if (booking.voucherId) {
                const subtotal = booking.ticketAmount + booking.comboAmount;
                const voucher = await VoucherRepository.findById(booking.voucherId, session);

                await VoucherService.assertUsable({ voucher, userId, subtotal, session });

                const consumed = await VoucherRepository.incrementUsage(voucher._id, session);
                if (!consumed) throw new AppError("Voucher đã hết lượt sử dụng", 409);

                try {
                    await VoucherUsageRepository.create({
                        voucherId: voucher._id,
                        userId,
                        bookingId,
                        session,
                    });
                } catch (err) {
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
                {
                    ...calculateTotals({
                        ticketAmount: booking.ticketAmount,
                        comboAmount: booking.comboAmount,
                        discountAmount,
                    }),
                    ...info,
                },
                session
            );

            if (updated.modifiedCount !== 1) {
                throw new AppError("Không thể xác nhận booking", 409);
            }

            // Tạo vé cho từng ghế
            const seats = await ShowtimeSeatRepository.findBookedSeatsByBooking({
                bookingId,
                userId,
                session,
            });
            if (seats.length !== expectedCount) {
                throw new AppError("Ghế không còn hợp lệ", 409);
            }
            bookedSeats = seats;

            await TicketRepository.createMany(
                seats.map((seat) => ({
                    bookingId,
                    userId,
                    showtimeId: booking.showtimeId,
                    showtimeSeatId: seat._id,
                    seatLabel: seat.seatNumber,
                    seatType: seat.seatType,
                    price: seat.price,
                })),
                session
            );
        });

        if (bookedSeats.length > 0) emitSeatRefs(bookedSeats, "BOOKED");

        return {
            success: true,
            message: alreadyConfirmed
                ? "Booking đã được xác nhận trước đó"
                : "Xác nhận booking thành công",
            data: { bookingId: String(bookingId) },
        };
    } finally {
        await session.endSession();
    }
};

/* ---------------- 5. Hủy cả booking ---------------- */
// PENDING: nhả ghế đang giữ.
// CONFIRMED: chỉ hủy khi còn cách giờ chiếu ít nhất CANCEL_BEFORE_SHOWTIME_MS,
// nhả ghế, hủy vé, hoàn lượt voucher.
// CANCELLED: trả thành công (idempotent, vì job dọn dẹp có thể đã hủy trước).

const cancelBooking = async ({ bookingId, userId }) => {
    if (!isId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }

    const session = await mongoose.startSession();
    let refs = [];
    let alreadyCancelled = false;

    try {
        await session.withTransaction(async () => {
            refs = [];
            alreadyCancelled = false;

            const booking = await BookingRepository.findBookingForUser({
                bookingId,
                userId,
                session,
            });
            if (!booking) throw new AppError("Không tìm thấy booking", 404);

            if (booking.status === "CANCELLED") {
                alreadyCancelled = true;
                return;
            }

            refs = await ShowtimeSeatRepository.findSeatRefsByBooking(bookingId, session);

            if (booking.status === "PENDING") {
                await ShowtimeSeatRepository.releaseSeats(bookingId, session);
                const result = await BookingRepository.cancelPendingBooking({
                    bookingId,
                    userId,
                    session,
                });
                if (result.modifiedCount !== 1) {
                    throw new AppError("Không thể hủy booking", 409);
                }
                return;
            }

            if (booking.status !== "CONFIRMED") {
                throw new AppError("Booking này không thể hủy", 409);
            }

            const showtime = await ShowtimeRepository.findById(booking.showtimeId, session);
            if (!showtime) throw new AppError("Không tìm thấy suất chiếu", 404);

            if (showtime.startTime.getTime() - Date.now() < CANCEL_BEFORE_SHOWTIME_MS) {
                throw new AppError(
                    `Chỉ có thể hủy vé trước giờ chiếu ít nhất ${CANCEL_CUTOFF_HOURS} giờ`,
                    409
                );
            }
            
            const usedTickets = await TicketRepository.countUsedByBooking(bookingId, session);
            if (usedTickets > 0) {
                throw new AppError("Đơn có vé đã được soát, không thể hủy", 409);
            }

            await ShowtimeSeatRepository.releaseBookedSeats(bookingId, session);
            await TicketRepository.cancelValidByBookingIds([bookingId], session);

            // Hoàn lượt voucher đã tiêu thụ lúc xác nhận
            if (booking.voucherId) await VoucherService.refundUsages([bookingId], session);

            const result = await BookingRepository.cancelConfirmedBooking({
                bookingId,
                userId,
                session,
            });
            if (result.modifiedCount !== 1) {
                throw new AppError("Booking đã thay đổi, vui lòng tải lại và thử lại", 409);
            }
        });

        if (refs.length > 0) emitSeatRefs(refs, "AVAILABLE");

        return {
            success: true,
            message: alreadyCancelled ? "Booking đã được hủy trước đó" : "Hủy booking thành công",
        };
    } finally {
        await session.endSession();
    }
};

/* ---------------- 6. Vé của tôi ---------------- */

const getMyTickets = async ({ userId, page = 1, limit = 100 }) => {
    const ticketsPage = Number(page);
    const ticketsLimit = Number(limit);
    if (
        !Number.isInteger(ticketsPage)
        || ticketsPage < 1
        || !Number.isInteger(ticketsLimit)
        || ticketsLimit < 1
        || ticketsLimit > 100
    ) {
        throw new AppError("Thông tin phân trang không hợp lệ", 400);
    }

    const { tickets, total } = await TicketRepository.listForUser({
        userId,
        page: ticketsPage,
        limit: ticketsLimit,
    });

    return {
        tickets: tickets.map((ticket) => {
            const booking = ticket.bookingId;
            return {
                ...ticket,
                bookingId: booking && {
                    _id: booking._id,
                    status: booking.status === "CONFIRMED"
                        ? "confirmed"
                        : booking.status === "CANCELLED"
                            ? "cancelled"
                            : "pending",
                    totalPrice: booking.totalAmount,
                    discountAmount: booking.discountAmount,
                    voucherCode: booking.voucherCode,
                    combos: (booking.combos || []).map((combo) => ({
                        name: combo.name,
                        quantity: combo.quantity,
                        price: combo.price,
                    })),
                    customerName: booking.customerName,
                    customerContact: booking.customerContact,
                },
            };
        }),
        pagination: {
            page: ticketsPage,
            limit: ticketsLimit,
            total,
            pages: Math.ceil(total / ticketsLimit),
        },
        cancellationCutoffHours: CANCEL_CUTOFF_HOURS,
    };
};

const getBooking = async ({ bookingId, userId }) => {
    if (!isId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }
    const booking = await BookingRepository.findBookingForUser({ bookingId, userId });
    if (!booking) throw new AppError("Không tìm thấy booking", 404);

    return {
        booking,
        // Chỉ booking đang chờ mới có đồng hồ đếm ngược
        hold_expires_at:
            booking.status === "PENDING"
                ? new Date(booking.createdAt.getTime() + SEAT_HOLD_DURATION_MS)
                : null,
    };
};

const BookingService = {
    holdSeats,
    setCombos,
    applyVoucher,
    removeVoucher,
    confirmBooking,
    cancelBooking,
    getMyTickets,
    getBooking,
};

export default BookingService;