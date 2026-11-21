import Booking from "../models/booking.model.js";

// Tạo booking 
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

const cancelBooking = async (bookingId, session) => {
    return Booking.updateOne(
        { _id: bookingId, status: "PENDING" },
        { $set: { status: "CANCELLED" } },
        { session }
    );
};

const BookingRepository = {
    createBooking,
    findPendingBooking,
    updatePricing,
    confirmBooking,
    cancelBooking,
};

export default BookingRepository;