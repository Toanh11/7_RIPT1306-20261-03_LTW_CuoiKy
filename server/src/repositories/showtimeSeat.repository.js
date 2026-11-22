import showtimeSeat from "../models/showtimeSeat.model.js";
import { SEAT_HOLD_DURATION_MS } from "../config/booking.js";

// Lấy thông tin ghế để giữ (dùng trong transaction)
const findSeatsForHold = async ({ showtimeId, seatIds, session }) => {
    return showtimeSeat
        .find({ showtime_id: showtimeId, seat_id: { $in: seatIds } })
        .session(session);
};

// Sơ đồ ghế của một suất chiếu
const findSeatsByShowtime = async (showtimeId) => {
    return showtimeSeat
        .find({ showtime_id: showtimeId })
        .select("seat_id seat_number price status locked_by locked_until")
        .lean();
};

// Ghế thuộc một booking của user (locked_by dùng để kiểm tra quyền sở hữu)
const findSeatsByBooking = async ({ bookingId, userId }) => {
    return showtimeSeat
        .find({ booking_id: bookingId, locked_by: userId })
        .select("seat_id seat_number price status locked_until")
        .lean();
};

// Đếm ghế thuộc booking
const countSeatsByBooking = async (bookingId, session) => {
    return showtimeSeat.countDocuments({ booking_id: bookingId }).session(session);
};

// Đếm ghế của booking còn đang được giữ (chưa hết hạn)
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

// Đếm ghế đang được dùng (đã bán hoặc đang giữ chưa hết hạn) của suất chiếu
const countInUseByShowtime = async (showtimeId, session) => {
    return showtimeSeat
        .countDocuments({
            showtime_id: showtimeId,
            $or: [
                { status: "BOOKED" },
                { status: "LOCKED", locked_until: { $gt: new Date() } },
            ],
        })
        .session(session);
};

// Tạo hàng loạt ghế cho suất chiếu, chạy lại nhiều lần không bị trùng
const upsertManyForShowtime = async (docs, session) => {
    const ops = docs.map((doc) => ({
        updateOne: {
            filter: { showtime_id: doc.showtime_id, seat_id: doc.seat_id },
            update: { $setOnInsert: doc },
            upsert: true,
        },
    }));

    return showtimeSeat.bulkWrite(ops, { session });
};

const deleteByShowtime = async (showtimeId, session) => {
    return showtimeSeat.deleteMany({ showtime_id: showtimeId }, { session });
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
                { status: "LOCKED", locked_until: { $lte: now } },
            ],
        },
        {
            $set: {
                status: "LOCKED",
                locked_by: userId,
                locked_until: new Date(now.getTime() + SEAT_HOLD_DURATION_MS),
                booking_id: bookingId,
            },
        },
        { session }
    );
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
        { $set: { status: "BOOKED", locked_until: null } },
        { session }
    );
};

// Giải phóng ghế của một booking
const releaseSeats = async (bookingId, session) => {
    return showtimeSeat.updateMany(
        { booking_id: bookingId, status: "LOCKED" },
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
        { status: "LOCKED", locked_until: { $lte: new Date() } },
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
    findSeatsByShowtime,
    findSeatsByBooking,
    countSeatsByBooking,
    countHeldSeatsByBooking,
    countInUseByShowtime,
    upsertManyForShowtime,
    deleteByShowtime,
    lockSeats,
    confirmSeats,
    releaseSeats,
    releaseExpiredSeats,
};