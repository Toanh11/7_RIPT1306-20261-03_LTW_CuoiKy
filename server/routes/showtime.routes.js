import { Router } from "express";
import {
  cancelShowtime,
  createShowtime,
  getSeatMap,
  getShowtime,
  listShowtimes,
  updateShowtime,
} from "../controllers/showtime.controller.js";
import { requireRole, verifyToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", listShowtimes);
router.get("/:id/seats", getSeatMap);
router.get("/:id", getShowtime);
router.post("/", verifyToken, requireRole("admin"), createShowtime);
router.put("/:id", verifyToken, requireRole("admin"), updateShowtime);
router.delete("/:id", verifyToken, requireRole("admin"), cancelShowtime);

export default router;
