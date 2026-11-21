import { Router } from "express";
import { cancelMyTicket, createBooking, getMyTickets } from "../controllers/booking.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/", verifyToken, createBooking);
router.get("/my-tickets", verifyToken, getMyTickets);
router.delete("/my-tickets/:id", verifyToken, cancelMyTicket);

export default router;
