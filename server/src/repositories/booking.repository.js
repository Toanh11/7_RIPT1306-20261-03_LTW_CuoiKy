import booking from "../models/booking.model.js";
import AppError from "../utils/AppError.js";

// Tạo booking
const createBooking = async (data, session) => {
    const [booking] = await booking.create(
        [data],
        { session }
    );

    return booking;
};

// Tìm booking PENDING
const findPendingBooking = async ({ bookingId, userId, session }) => {
    return booking.findOne({
        _id: bookingId,
        user_id: userId,
        status: "PENDING",
    }).session(session);
};

// Xác nhận booking
const confirmBooking = async (bookingId, session) => {
    return booking.updateOne(
            {
                _id: bookingId,
                status: "PENDING",
            },
            {
                $set: {
                    status: "CONFIRMED",
                },
            },
            { session }
        );
};

// Hủy booking
const cancelBooking = async (bookingId, session) => {
    return booking.updateOne(
        {
            _id: bookingId,
            status: "PENDING",
        },
        {
            $set: {
                status: "CANCELLED",
            },
        },
        { session }
    );
};

const BookingRepository = {
    createBooking,
    findPendingBooking,
    confirmBooking,
    cancelBooking,
};

export default BookingRepository;
