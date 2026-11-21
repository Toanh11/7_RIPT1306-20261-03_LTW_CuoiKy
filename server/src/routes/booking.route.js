import express from "express"
import BookingController from "../controllers/booking.controller.js";
import { bookingLimiter, seatHoldLimiter } from "../middlewares/rateLimiter.js"

const router = express.Router();

router.post("/hold", seatHoldLimiter, BookingController.holdSeats);
router.post("/:bookingId/confirm", bookingLimiter, BookingController.confirmBooking);
router.post("/:bookingId/cancel", bookingLimiter, BookingController.cancelBooking);

export default router;
