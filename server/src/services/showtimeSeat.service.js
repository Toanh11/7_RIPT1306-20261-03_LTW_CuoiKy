import mongoose from "mongoose";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import BookingRepository from "../repositories/booking.repository.js";
import AppError from "../utils/AppError.js";
import { SEAT_HOLD_DURATION_MS, HOLD_GRACE_MS } from "../config/booking.js";

// 1. Sơ đồ ghế 
// Ghế LOCKED đã hết hạn được hiển thị là AVAILABLE ngay,
// không cần chờ job dọn dẹp chạy.
const getSeatMap = async ({ showtimeId, userId }) => {
    if (!mongoose.isValidObjectId(showtimeId)) {
        throw new AppError("Suất chiếu không hợp lệ", 400);
    }

    const now = new Date();
    const rawSeats = await ShowtimeSeatRepository.findSeatsByShowtime(showtimeId);

    if (rawSeats.length === 0) {
        throw new AppError("Suất chiếu chưa có sơ đồ ghế", 404);
    }

    const seats = rawSeats
        .map((seat) => {
            const lockExpired =
                seat.status === "LOCKED" && seat.locked_until <= now;
            const status = lockExpired ? "AVAILABLE" : seat.status;

            return {
                seat_id: seat.seat_id,
                seat_number: seat.seat_number,
                price: seat.price,
                status,
                // Không trả locked_by của người khác, chỉ cho biết ghế có phải của mình không
                is_mine:
                    status === "LOCKED" &&
                    !!userId &&
                    String(seat.locked_by) === String(userId),
            };
        })
        // Sắp xếp tự nhiên: A2 đứng trước A10
        .sort((a, b) => a.seat_number.localeCompare(b.seat_number, undefined, { numeric: true }));

    const summary = seats.reduce(
        (acc, seat) => {
            acc.total += 1;
            acc[seat.status.toLowerCase()] += 1;
            return acc;
        },
        { total: 0, available: 0, locked: 0, booked: 0 }
    );

    return { showtime_id: showtimeId, summary, seats };
};

// 2. Ghế của một booking 
// Dùng cho màn hình chọn combo để hiển thị ghế đã chọn
const getBookingSeats = async ({ bookingId, userId }) => {
    if (!mongoose.isValidObjectId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }

    const seats = await ShowtimeSeatRepository.findSeatsByBooking({ bookingId, userId });
    if (seats.length === 0) throw new AppError("Không tìm thấy ghế của booking", 404);

    return {
        seats,
        ticket_amount: seats.reduce((sum, s) => sum + s.price, 0),
    };
};

// 3. Tạo ghế khi có suất chiếu mới 
const createSeatsForShowtime = async ({ showtimeId, roomId, roomSeats, priceByType, defaultPrice, }) => {
    if (!Array.isArray(roomSeats) || roomSeats.length === 0) {
        throw new AppError("Phòng chiếu chưa có ghế", 400);
    }

    const docs = roomSeats.map((seat) => {
        const price = priceByType?.[seat.type] ?? defaultPrice;
        if (typeof price !== "number" || price < 0) {
            throw new AppError(`Chưa có giá cho ghế ${seat.seat_number}`, 400);
        }

        return {
            showtime_id: showtimeId,
            room_id: roomId,
            seat_id: seat._id,
            seat_number: seat.seat_number,
            price,
            status: "AVAILABLE",
            locked_by: null,
            locked_until: null,
            booking_id: null,
        };
    });

    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await ShowtimeSeatRepository.upsertManyForShowtime(docs, session);
        });

        return {
            success: true,
            message: "Tạo ghế cho suất chiếu thành công",
            created: result.upsertedCount,
            skipped: docs.length - result.upsertedCount, // đã tồn tại từ trước
        };
    } 
    finally {
        await session.endSession();
    }
};

// 4. Xóa ghế của suất chiếu 

const removeSeatsForShowtime = async ({ showtimeId }) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            const inUse = await ShowtimeSeatRepository.countInUseByShowtime(showtimeId, session);
            if (inUse > 0) {
                throw new AppError("Suất chiếu đã có ghế được đặt hoặc đang được giữ", 409);
            }

            await ShowtimeSeatRepository.deleteByShowtime(showtimeId, session);
        });

        return { success: true, message: "Đã xóa ghế của suất chiếu" };
    } 
    finally {
        await session.endSession();
    }
};

// 5. Dọn ghế và booking hết hạn (cho cron job) 
const releaseExpiredHolds = async () => {
    // Booking PENDING cũ hơn thời gian giữ ghế (+ độ trễ an toàn) là đã hết hạn
    const cutoff = new Date(Date.now() - SEAT_HOLD_DURATION_MS - HOLD_GRACE_MS);
    const seatResult = await ShowtimeSeatRepository.releaseExpiredSeats();
    const bookingResult = await BookingRepository.cancelExpiredPendingBookings(cutoff);

    return {
        releasedSeats: seatResult.modifiedCount,
        cancelledBookings: bookingResult.modifiedCount,
    };
};

const ShowtimeSeatService = {
    getSeatMap,
    getBookingSeats,
    createSeatsForShowtime,
    removeSeatsForShowtime,
    releaseExpiredHolds,
};

export default ShowtimeSeatService;