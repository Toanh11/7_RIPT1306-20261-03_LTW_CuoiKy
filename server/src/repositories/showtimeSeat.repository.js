import showtimeSeat from "../models/showtimeSeat.model.js";

// Lấy thông tin ghế
const findSeatsForHold = async ({ showtimeId, seatIds, session }) => {
    return showtimeSeat.find({
        showtime_id: showtimeId,
        seat_id: { $in: seatIds },
    }).session(session);
};

// Atomic Update: giữ nhiều ghế
const lockSeats = async ({ showtimeId, seatIds, userId, bookingId, session }) => {
    const now = new Date();

    return showtimeSeat.updateMany(
        {
        showtime_id: showtimeId,
        seat_id: { $in: seatIds },

        $or: [
            { status: "AVAILABLE" },
            {
                status: "LOCKED",
                locked_until: { $lte: now },
            },
        ],
        },
        {
        $set: {
            status: "LOCKED",
            locked_by: userId,
            locked_until: new Date( now.getTime() + 5 * 60 * 1000 ),
            booking_id: bookingId,
        },
        },
        { session }
    );
};

// Đếm số ghế thuộc booking
const countSeatsByBooking = async (bookingId, session) => {
    return showtimeSeat.countDocuments({ booking_id: bookingId }).session(session);
};

// Đếm ghế của booking còn đang được giữ 
const countHeldSeatsByBooking = async ({ bookingId, userId, session }) => {
    return showtimeSeat
        .countDocuments({
            booking_id: bookingId,
            locked_by: userId,
            status: "LOCKED",
            locked_until: { $gt: new Date() },
        })
        .session(session);
};

// Xác nhận ghế
const confirmSeats = async ({ bookingId, userId, session }) => {
    return showtimeSeat.updateMany(
        {
            booking_id: bookingId,
            locked_by: userId,
            status: "LOCKED",
            locked_until: { $gt: new Date() },
        },
        {
            $set: {
                status: "BOOKED",
                locked_until: null,
            },
        },
        { session }
    );
};

// Giải phóng ghế
const releaseSeats = async (bookingId, session) => {
    return showtimeSeat.updateMany(
        {
            booking_id: bookingId,
            status: "LOCKED",
        },
        {
            $set: {
                status: "AVAILABLE",
                locked_by: null,
                locked_until: null,
                booking_id: null,
            },
        },
        { session }
    );
};

// Giải phóng tất cả ghế hết hạn
const releaseExpiredSeats = async () => {
    return showtimeSeat.updateMany(
        {
            status: "LOCKED",
            locked_until: { $lte: new Date() },
        },
        {
            $set: {
                status: "AVAILABLE",
                locked_by: null,
                locked_until: null,
                booking_id: null,
            },
        }
    );
};

export default {
    findSeatsForHold,
    lockSeats,
    countSeatsByBooking,
    countHeldSeatsByBooking,
    confirmSeats,
    releaseSeats,
    releaseExpiredSeats,
};
