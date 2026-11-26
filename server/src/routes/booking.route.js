import express from "express";
import BookingController from "../controllers/booking.controller.js";
import TicketController from "../controllers/ticket.controller.js";
import { verifyToken, requireCustomer } from "../middlewares/auth.js";
import { bookingLimiter, seatHoldLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

// verifyToken PHẢI đứng trước limiter thì limiter mới key theo user
router.use(verifyToken, bookingLimiter, requireCustomer);

router.get("/my-tickets", BookingController.getMyTickets);
router.delete("/my-tickets/:id", BookingController.cancelMyTickets);
router.get("/:bookingId", BookingController.getBooking);
router.post("/hold", seatHoldLimiter, BookingController.holdSeats);
router.get("/:bookingId/seats", BookingController.getBookingSeats);
router.put("/:bookingId/combos", BookingController.setCombos);
router.post("/:bookingId/voucher", BookingController.applyVoucher);
router.delete("/:bookingId/voucher", BookingController.removeVoucher);
router.post("/:bookingId/confirm", BookingController.confirmBooking);
router.post("/:bookingId/cancel", BookingController.cancelBooking);
router.get("/:bookingId/tickets", TicketController.getBookingTickets);

export default router;