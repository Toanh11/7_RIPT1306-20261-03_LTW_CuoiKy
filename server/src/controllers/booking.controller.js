import BookingService from "../services/booking.service.js";

const holdSeats = async (req, res, next) => {
    try {
        const { showtimeId, seatIds } = req.body;
        const result = await BookingService.holdSeats({
            userId: req.user._id,
            showtimeId,
            seatIds,
        });

        return res.status(201).json({
            success: true,
            message: result.message,
            data: result.booking,
        });
    } 
    catch (error) {
        next(error);
    }
};

const confirmBooking = async (req, res, next) => {
    try {
        const result = await BookingService.confirmBooking({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });

        return res.status(200).json(result);
    } 
    catch (error) {
        next(error);
    }
};

const cancelBooking = async (req, res, next) => {
    try {
        const result = await BookingService.cancelBooking({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });

        return res.status(200).json(result);
    } 
    catch (error) {
        next(error);
    }
};

const BookingController = {
    holdSeats,
    confirmBooking,
    cancelBooking,
};

export default BookingController;
