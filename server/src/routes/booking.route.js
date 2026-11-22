import express from "express"
import BookingController from "../controllers/booking.controller.js";
import { bookingLimiter, seatHoldLimiter } from "../middlewares/rateLimiter.js"

const router = express.Router();

router.post("/hold", BookingController.holdSeats);
router.get("/:bookingId/seats", BookingController.getBookingSeats);
router.put("/:bookingId/combos", BookingController.setCombos);
router.post("/:bookingId/voucher", BookingController.applyVoucher);
router.delete("/:bookingId/voucher", BookingController.removeVoucher);
router.post("/:bookingId/confirm", BookingController.confirmBooking);
router.post("/:bookingId/cancel", BookingController.cancelBooking);

export default router;
