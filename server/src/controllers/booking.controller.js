import BookingService from "../services/booking.service.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";

const holdSeats = async (req, res, next) => {
    try {
        const { showtimeId, seatIds } = req.body ?? {};
        const result = await BookingService.holdSeats({
            userId: req.user._id,
            showtimeId,
            seatIds,
        });
        
        return res.status(201).json({
            success: true,
            message: result.message,
            data: result.booking,
            hold_expires_at: result.hold_expires_at,
        });
    } 
    catch (error) {
        next(error);
    }
};

const getBookingSeats = async (req, res, next) => {
    try {
        const data = await ShowtimeSeatService.getBookingSeats({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

const confirmBooking = async (req, res, next) => {
    try {
        const result = await BookingService.confirmBooking({
            bookingId: req.params.bookingId,
            userId: req.user._id,
            recipient: req.body,
        });
        return res.status(200).json(result);
    } 
    catch (error) {
        next(error);
    }
};

const getBooking = async (req, res, next) => {
    try {
        const result = await BookingService.getBooking({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });
        return res.status(200).json({
            success: true,
            data: result.booking,
            hold_expires_at: result.hold_expires_at,
        });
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

const getMyTickets = async (req, res, next) => {
    try {
        const result = await BookingService.getMyTickets({
            userId: req.user._id,
            page: req.query.page,
            limit: req.query.limit,
        });
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
};

const cancelMyTickets = async (req, res, next) => {
    try {
        const result = await BookingService.cancelBooking({
            bookingId: req.params.id,
            userId: req.user._id,
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const setCombos = async (req, res, next) => {
    try {
        const result = await BookingService.setCombos({
            bookingId: req.params.bookingId,
            userId: req.user._id,
            items: req.body?.combos, 
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const applyVoucher = async (req, res, next) => {
    try {
        const result = await BookingService.applyVoucher({
            bookingId: req.params.bookingId,
            userId: req.user._id,
            code: req.body?.code,
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const removeVoucher = async (req, res, next) => {
    try {
        const result = await BookingService.removeVoucher({
            bookingId: req.params.bookingId,
            userId: req.user._id,
        });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const BookingController = {
    holdSeats,
    getBookingSeats,
    getBooking,
    setCombos,
    applyVoucher,
    removeVoucher,
    confirmBooking,
    cancelBooking,
    getMyTickets,
    cancelMyTickets,
};

export default BookingController;
