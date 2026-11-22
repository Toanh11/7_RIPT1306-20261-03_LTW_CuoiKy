import express from "express"
import ShowtimeSeatController from "../controllers/showtimeSeat.controller.js";

const router = express.Router();

router.get("/showtimes/:showtimeId/seats", ShowtimeSeatController.getSeatMap);

export default router;
