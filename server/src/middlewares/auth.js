import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import {
  findActiveRefreshSession,
  findUserById,
} from "../repositories/auth.repository.js";

const getJwtSecret = () => process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET;

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Thiếu Bearer token" });
  }

  const secret = getJwtSecret();
  if (!secret) {
    return next(new Error("Missing JWT_SECRET environment variable"));
  }

  try {
    const decoded = jwt.verify(authHeader.slice(7), secret);
    if (
      !decoded
      || typeof decoded !== "object"
      || !decoded.id
      || !mongoose.isValidObjectId(decoded.tokenId)
      || decoded.tokenType === "refresh"
    ) {
      return res.status(401).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
    }

    const session = await findActiveRefreshSession({
      _id: decoded.tokenId,
      userId: decoded.id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      return res.status(401).json({ message: "Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi" });
    }

    const user = await findUserById(decoded.id, { select: "_id role isActive" });
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Tài khoản không tồn tại hoặc đã bị khóa" });
    }

    req.user = {
      id: user._id.toString(),
      _id: user._id,
      role: user.role,
      tokenId: decoded.tokenId,
    };
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
    }
    return next(error);
  }
};

const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Chưa xác thực người dùng" });
    }

    if (req.user.role !== role) {
      return res.status(403).json({ message: "Bạn không có quyền thực hiện hành động này" });
    }

    return next();
  };
};
const requireCustomer = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Chưa xác thực người dùng" });
  }

  if (req.user.role === "admin") {
    return res.status(403).json({
      message: "Tài khoản quản trị không thể đặt vé hoặc xem vé của khách",
    });
  }

  return next();
};

const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) return next();

  // Token lỗi/hết hạn: bỏ qua, đi tiếp như khách
  const guestRes = {
    status: () => guestRes,
    json: () => next(),
  };
  return verifyToken(req, guestRes, next);
};

export { verifyToken, requireRole, optionalAuth , requireCustomer };
