import showtimeSeat from "../models/showtimeSeat.model.js";
import { SEAT_HOLD_DURATION_MS } from "../config/booking.js";

/* ---------- Đọc ---------- */

const findSeatsForHold = async ({ showtimeId, seatIds, session }) => {
    return showtimeSeat
        .find({ showtimeId, seatId: { $in: seatIds } })
        .session(session);
};

const findSeatsByShowtime = async (showtimeId) => {
    return showtimeSeat
        .find({ showtimeId })
        .select("seatId seatNumber seatType seatRow seatCol price status lockedBy lockedUntil")
        .lean();
};

// lockedBy dùng để kiểm tra quyền sở hữu
const findSeatsByBooking = async ({ bookingId, userId }) => {
    return showtimeSeat
        .find({ bookingId, lockedBy: userId })
        .select("seatId seatNumber seatType price status lockedUntil")
        .lean();
};

// Ghế đã BOOKED của booking, dùng để tạo vé
const findBookedSeatsByBooking = async ({ bookingId, userId, session }) => {
    return showtimeSeat
        .find({ bookingId, lockedBy: userId, status: "BOOKED" })
        .session(session)
        .lean();
};

const countSeatsByBooking = async (bookingId, session) => {
    return showtimeSeat.countDocuments({ bookingId }).session(session);
};

const countHeldSeatsByBooking = async ({ bookingId, userId, session }) => {
    return showtimeSeat
        .countDocuments({
            bookingId,
            lockedBy: userId,
            status: "LOCKED",
            lockedUntil: { $gt: new Date() },
        })
        .session(session);
};

/* ---------- Ghi ---------- */

// Khóa theo seatNumber vì ghế được sinh từ Room (seatId chỉ là id mới)
const upsertManyForShowtime = async (docs, session) => {
    const ops = docs.map((doc) => ({
        updateOne: {
            filter: { showtimeId: doc.showtimeId, seatNumber: doc.seatNumber },
            update: { $setOnInsert: doc },
            upsert: true,
        },
    }));

    return showtimeSeat.bulkWrite(ops, { session });
};

// Đổi giá cho ghế còn trống (ghế đã giữ/đã bán giữ nguyên giá)
const updatePriceByType = async ({ showtimeId, seatType, price, session }) => {
    return showtimeSeat.updateMany(
        { showtimeId, seatType, status: "AVAILABLE" },
        { $set: { price } },
        { session }
    );
};

// Hủy toàn bộ ghế khi hủy suất chiếu (giữ bookingId để tra cứu)
const cancelByShowtime = async (showtimeId, session) => {
    return showtimeSeat.updateMany(
        { showtimeId },
        { $set: { status: "CANCELLED", lockedBy: null, lockedUntil: null } },
        { session }
    );
};

// Atomic Update: giữ nhiều ghế
const lockSeats = async ({ showtimeId, seatIds, userId, bookingId, session }) => {
    const now = new Date();

    return showtimeSeat.updateMany(
        {
            showtimeId,
            seatId: { $in: seatIds },
            $or: [
                { status: "AVAILABLE" },
                { status: "LOCKED", lockedUntil: { $lte: now } },
            ],
        },
        {
            $set: {
                status: "LOCKED",
                lockedBy: userId,
                lockedUntil: new Date(now.getTime() + SEAT_HOLD_DURATION_MS),
                bookingId,
            },
        },
        { session }
    );
};

const confirmSeats = async ({ bookingId, userId, session }) => {
    return showtimeSeat.updateMany(
        {
            bookingId,
            lockedBy: userId,
            status: "LOCKED",
            lockedUntil: { $gt: new Date() },
        },
        { $set: { status: "BOOKED", lockedUntil: null } },
        { session }
    );
};

const releaseSeats = async (bookingId, session) => {
    return showtimeSeat.updateMany(
        { bookingId, status: "LOCKED" },
        {
            $set: {
                status: "AVAILABLE",
                lockedBy: null,
                lockedUntil: null,
                bookingId: null,
            },
        },
        { session }
    );
};

const releaseBookedSeats = (bookingId, session) => showtimeSeat.updateMany(
    { bookingId, status: "BOOKED" },
    {
        $set: {
            status: "AVAILABLE",
            lockedBy: null,
            lockedUntil: null,
            bookingId: null,
        },
    },
    { session }
);

const releaseExpiredSeats = async () => {
    return showtimeSeat.updateMany(
        { status: "LOCKED", lockedUntil: { $lte: new Date() } },
        {
            $set: {
                status: "AVAILABLE",
                lockedBy: null,
                lockedUntil: null,
                bookingId: null,
            },
        }
    );
};

// Trả ghế đã BOOKED về trống khi hủy vé lẻ
const releaseBookedSeat = async ({ showtimeSeatId, bookingId, session }) => {
    return showtimeSeat.updateOne(
        { _id: showtimeSeatId, bookingId, status: "BOOKED" },
        {
            $set: {
                status: "AVAILABLE",
                lockedBy: null,
                lockedUntil: null,
                bookingId: null,
            },
        },
        { session }
    );
};

// Ghế trong danh sách mà KHÔNG thuộc booking này (tức người khác đã lấy)
const findConflictSeats = async ({ showtimeId, seatIds, bookingId, session }) => {
    return showtimeSeat
        .find({ showtimeId, seatId: { $in: seatIds }, bookingId: { $ne: bookingId } })
        .select("seatId seatNumber")
        .session(session)
        .lean();
};

// Dùng để emit realtime khi hủy booking
const findSeatRefsByBooking = async (bookingId, session) => {
    return showtimeSeat.find({ bookingId }).select("seatId showtimeId").session(session).lean();
};

// Như releaseExpiredSeats nhưng trả về danh sách ghế đã nhả để emit
const releaseExpiredSeatsWithRefs = async () => {
    const now = new Date();
    const expired = await showtimeSeat
        .find({ status: "LOCKED", lockedUntil: { $lte: now } })
        .select("_id seatId showtimeId")
        .lean();
    if (expired.length === 0) return { modifiedCount: 0, refs: [] };

    const result = await showtimeSeat.updateMany(
        { _id: { $in: expired.map((s) => s._id) }, status: "LOCKED", lockedUntil: { $lte: now } },
        { $set: { status: "AVAILABLE", lockedBy: null, lockedUntil: null, bookingId: null } }
    );
    return { modifiedCount: result.modifiedCount, refs: expired };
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
    releaseBookedSeat,
    findConflictSeats,
    findSeatRefsByBooking,
    releaseExpiredSeatsWithRefs,
};