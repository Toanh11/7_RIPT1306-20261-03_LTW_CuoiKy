import { Router } from "express";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  updateCoupon,
  validateCoupon,
  listAvailableCoupons,
} from "../controllers/voucher.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.js";

const router = Router();

router.post("/validate", verifyToken, validateCoupon);
router.get("/available", verifyToken, listAvailableCoupons);
router.get("/", verifyToken, requireRole("admin"), listCoupons);
router.post("/", verifyToken, requireRole("admin"), createCoupon);
router.put("/:id", verifyToken, requireRole("admin"), updateCoupon);
router.delete("/:id", verifyToken, requireRole("admin"), deleteCoupon);

export default router;
