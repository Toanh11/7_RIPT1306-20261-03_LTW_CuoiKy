
import mongoose from "mongoose";
import BookingRepository from "../repositories/booking.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";

const holdSeats = async ({ userId, showtimeId, seatIds }) => {
  // Kiểm tra dữ liệu đầu vào
    const uniqueSeatIds = [ ...new Set(seatIds.map(id => id.toString())) ];

    if (
        uniqueSeatIds.length === 0 ||
        uniqueSeatIds.length !== seatIds.length
    ) {
        throw new AppError("Danh sách ghế không hợp lệ", 400);
    }

    const session = await mongoose.startSession();
    let booking;

    try {
        await session.withTransaction(async () => {
            // Bước 1: Lấy thông tin ghế
            const seats = await ShowtimeSeatRepository.findSeatsForHold({
                showtimeId,
                seatIds: uniqueSeatIds,
                session,
            });

            if (seats.length !== uniqueSeatIds.length) {
                throw new AppError("Một số ghế không tồn tại", 404);
            }

            // Bước 2: Tính tổng tiền từ database
            const totalAmount = seats.reduce( (total, seat) => total + seat.price, 0 );

            // Bước 3: Tạo booking PENDING
            const newBooking = await BookingRepository.createBooking(
                {
                    user_id: userId,
                    showtime_id: showtimeId,
                    total_amount: totalAmount,
                    status: "PENDING",
                },
                session
            );

            // Bước 4: Atomic Update
            const result = await ShowtimeSeatRepository.lockSeats({
                showtimeId,
                seatIds: uniqueSeatIds,
                userId,
                bookingId: newBooking._id,
                session
            });

            // Bước 5: Kiểm tra kết quả
            if (result.modifiedCount !== uniqueSeatIds.length) {
                throw new AppError("Một hoặc nhiều ghế đã được người khác giữ", 409);
            }

            booking = newBooking;
        });

        return {
            booking,
            message: "Giữ ghế thành công",
        };

    } 
    finally {
        await session.endSession();
    }
};

const confirmBooking = async ({ bookingId, userId }) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {

            // Bước 1: Kiểm tra booking
            const booking = await BookingRepository.findPendingBooking({
                bookingId,
                userId,
                session,
            });

            if (!booking) {
                throw new AppError("Booking không hợp lệ", 404);
            }

            // Bước 2: Đếm số ghế
            const expectedCount = await ShowtimeSeatRepository.countSeatsByBooking(
                bookingId,
                session
            );

            if (expectedCount === 0) {
                throw new AppError("Booking không có ghế", 400);
            }

            // Bước 3: Xác nhận ghế
            const result = await ShowtimeSeatRepository.confirmSeats({
                bookingId,
                userId,
                session,
            });

            if (result.modifiedCount !== expectedCount) {
                throw new AppError("Ghế đã hết hạn hoặc không còn hợp lệ", 409);
            }

            // Bước 4: Xác nhận booking
            const updated = await BookingRepository.confirmBooking(
                bookingId,
                session
            );

            if (updated.modifiedCount !== 1) {
                throw new AppError("Không thể xác nhận booking", 409);
            }
        });

        return {
            success: true,
            message: "Xác nhận booking thành công",
        };

    } 
    finally {
        await session.endSession();
    }
};


const cancelBooking = async ({ bookingId, userId }) => {
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {

            const booking = await BookingRepository.findPendingBooking({
                bookingId,
                userId,
                session,
            });

            if (!booking) {
                throw new AppError("Booking không hợp lệ", 404);
            }

            // Giải phóng ghế
            await ShowtimeSeatRepository.releaseSeats(
                bookingId,
                session
            );

            // Hủy booking
            const result = await BookingRepository.cancelBooking(
                bookingId,
                session
            );

            if (result.modifiedCount !== 1) {
                throw new AppError("Không thể hủy booking", 409);
            }
        });

        return {
            success: true,
            message: "Hủy booking thành công",
        };

    } 
    finally {
        await session.endSession();
    }
};

const BookingService = {
    holdSeats,
    confirmBooking,
    cancelBooking,
};

export default BookingService;
