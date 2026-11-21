import { Router } from "express";
import { authLimiter} from "../middlewares/rateLimiter.js"
import {
  forgotPassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  resendOtp,
  resetPassword,
  verifyEmail,
  verifyResetOtp,
} from "../controllers/auth.controller.js";
import { verifyToken } from "../middlewares/auth.js";

const router = Router();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/verify-email", authLimiter, verifyEmail);
router.post("/resend-otp", authLimiter, resendOtp);
router.post("/refresh", authLimiter, refresh);
router.post("/logout", authLimiter, verifyToken, logout);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/verify-reset-otp", authLimiter, verifyResetOtp);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/me", verifyToken, getMe);

export default router;