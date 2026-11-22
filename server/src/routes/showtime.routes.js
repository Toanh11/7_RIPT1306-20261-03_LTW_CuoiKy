import { Router } from "express";
import {
  cancelShowtime,
  createShowtime,
  getSeatMap,
  getShowtime,
  listShowtimes,
  updateShowtime,
} from "../controllers/showtime.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createShowtimeSchema, listShowtimesQuerySchema } from "../validators/showtime.validator.js";

const router = Router();
router.get("/", validate(listShowtimesQuerySchema, "query"), listShowtimes);
router.get("/:id/seats", getSeatMap);
router.get("/:id", getShowtime);
router.post("/", verifyToken, requireRole("admin"), validate(createShowtimeSchema), createShowtime);
router.put("/:id", verifyToken, requireRole("admin"), updateShowtime);
router.delete("/:id", verifyToken, requireRole("admin"), cancelShowtime);

export default router;
