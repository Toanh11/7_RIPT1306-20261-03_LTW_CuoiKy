import Booking from "../models/booking.model.js";

const createBooking = async (data, session) => {
    const [created] = await Booking.create([data], { session });
    return created;
};

const findPendingBooking = async ({ bookingId, userId, session }) => {
    return Booking.findOne({
        _id: bookingId,
        user_id: userId,
        status: "PENDING",
    }).session(session);
};

const findBookingForUser = ({ bookingId, userId, session }) => {
    return Booking.findOne({ _id: bookingId, user_id: userId }).session(session);
};

// Đếm booking PENDING còn trong thời gian giữ ghế của một user
const countActivePending = async ({ userId, since, session }) => {
    return Booking.countDocuments({
        user_id: userId,
        status: "PENDING",
        createdAt: { $gt: since },
    }).session(session);
};

// Cập nhật combo / voucher / tổng tiền của booking PENDING
const updatePricing = async ({ bookingId, userId, fields, session }) => {
    return Booking.findOneAndUpdate(
        { _id: bookingId, user_id: userId, status: "PENDING" },
        { $set: fields },
        { new: true, session }
    );
};

// Xác nhận booking, đồng thời chốt lại số tiền cuối cùng
const confirmBooking = async (bookingId, finalFields, session) => {
    return Booking.updateOne(
        { _id: bookingId, status: "PENDING" },
        { $set: { status: "CONFIRMED", ...finalFields } },
        { session }
    );
};

const cancelPendingBooking = async ({ bookingId, userId, session }) => {
    return Booking.updateOne(
        { _id: bookingId, user_id: userId, status: "PENDING" },
        { $set: { status: "CANCELLED", cancelled_at: new Date() } },
        { session }
    );
};

const cancelConfirmedBooking = async ({ bookingId, userId, session }) => {
    return Booking.updateOne(
        { _id: bookingId, user_id: userId, status: "CONFIRMED" },
        { $set: { status: "CANCELLED", cancelled_at: new Date() } },
        { session }
    );
};

// Hủy các booking PENDING đã quá thời gian giữ ghế
const cancelExpiredPendingBookings = async (createdBefore) => {
    return Booking.updateMany(
        { status: "PENDING", createdAt: { $lte: createdBefore } },
        { $set: { status: "CANCELLED", cancelled_at: new Date() } }
    );
};

const BookingRepository = {
    createBooking,
    findPendingBooking,
    findBookingForUser,
    countActivePending,
    updatePricing,
    confirmBooking,
    cancelPendingBooking,
    cancelConfirmedBooking,
    cancelExpiredPendingBookings,
};

export default BookingRepository;