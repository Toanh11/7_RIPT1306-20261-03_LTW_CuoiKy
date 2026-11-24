import showtimeSeat from "../models/showtimeSeat.model.js";
import { SEAT_HOLD_DURATION_MS } from "../config/booking.js";

/* ---------- Đọc ---------- */

const findSeatsForHold = async ({ showtimeId, seatIds, session }) => {
    return showtimeSeat
        .find({ showtime_id: showtimeId, seat_id: { $in: seatIds } })
        .session(session);
};

const findSeatsByShowtime = async (showtimeId) => {
    return showtimeSeat
        .find({ showtime_id: showtimeId })
        .select("seat_id seat_number seat_type seat_row seat_col price status locked_by locked_until")
        .lean();
};

// locked_by dùng để kiểm tra quyền sở hữu
const findSeatsByBooking = async ({ bookingId, userId }) => {
    return showtimeSeat
        .find({ booking_id: bookingId, locked_by: userId })
        .select("seat_id seat_number seat_type price status locked_until")
        .lean();
};

// Ghế đã BOOKED của booking, dùng để tạo vé
const findBookedSeatsByBooking = async ({ bookingId, userId, session }) => {
    return showtimeSeat
        .find({ booking_id: bookingId, locked_by: userId, status: "BOOKED" })
        .session(session)
        .lean();
};

const countSeatsByBooking = async (bookingId, session) => {
    return showtimeSeat.countDocuments({ booking_id: bookingId }).session(session);
};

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

/* ---------- Ghi ---------- */

// Khóa theo seat_number vì ghế được sinh từ Room (seat_id chỉ là id mới)
const upsertManyForShowtime = async (docs, session) => {
    const ops = docs.map((doc) => ({
        updateOne: {
            filter: { showtime_id: doc.showtime_id, seat_number: doc.seat_number },
            update: { $setOnInsert: doc },
            upsert: true,
        },
    }));

    return showtimeSeat.bulkWrite(ops, { session });
};

// Đổi giá cho ghế còn trống (ghế đã giữ/đã bán giữ nguyên giá)
const updatePriceByType = async ({ showtimeId, seatType, price, session }) => {
    return showtimeSeat.updateMany(
        { showtime_id: showtimeId, seat_type: seatType, status: "AVAILABLE" },
        { $set: { price } },
        { session }
    );
};

// Hủy toàn bộ ghế khi hủy suất chiếu (giữ booking_id để tra cứu)
const cancelByShowtime = async (showtimeId, session) => {
    return showtimeSeat.updateMany(
        { showtime_id: showtimeId },
        { $set: { status: "CANCELLED", locked_by: null, locked_until: null } },
        { session }
    );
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

const releaseBookedSeats = (bookingId, session) => showtimeSeat.updateMany(
    { booking_id: bookingId, status: "BOOKED" },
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
    findBookedSeatsByBooking,
    countSeatsByBooking,
    countHeldSeatsByBooking,
    upsertManyForShowtime,
    updatePriceByType,
    cancelByShowtime,
    lockSeats,
    confirmSeats,
    releaseSeats,
    releaseBookedSeats,
    releaseExpiredSeats,
};