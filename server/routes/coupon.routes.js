import { Router } from "express";
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  updateCoupon,
  validateCoupon,
} from "../controllers/coupon.controller.js";
import { requireRole, verifyToken } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/validate", verifyToken, validateCoupon);
router.get("/", verifyToken, requireRole("admin"), listCoupons);
router.post("/", verifyToken, requireRole("admin"), createCoupon);
router.put("/:id", verifyToken, requireRole("admin"), updateCoupon);
router.delete("/:id", verifyToken, requireRole("admin"), deleteCoupon);

export default router;
