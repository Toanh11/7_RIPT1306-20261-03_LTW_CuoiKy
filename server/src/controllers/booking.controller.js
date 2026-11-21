import * as bookingService from "../services/booking.service.js";
import BookingServiceError from "../services/booking.errors.js";

const handle = (action) => async (req, res, next) => {
  try {
    return await action(req, res);
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.status).json({ message: error.message });
    }
    return next(error);
  }
};

const getMyTickets = handle(async (req, res) => {
  const result = await bookingService.getMyTickets(req.user.id, req.query);
  return res.status(200).json(result);
});

const createBooking = handle(async (req, res) => {
  const { booking, tickets } = await bookingService.createBooking(req.user.id, req.body);
  return res.status(201).json({ message: "Đặt vé thành công", booking, tickets });
});

const cancelMyTicket = handle(async (req, res) => {
  const booking = await bookingService.cancelMyTicket(req.user.id, req.params.id);
  return res.status(200).json({ message: "Hủy vé thành công", booking });
});

export { getMyTickets, createBooking, cancelMyTicket };
