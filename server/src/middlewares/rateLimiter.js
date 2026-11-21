import rateLimit, { ipKeyGenerator } from "express-rate-limit";

// Key theo user nếu đã đăng nhập, không thì theo IP
const userOrIpKey = (req) => req.user?._id ? `user:${req.user._id}` : ipKeyGenerator(req.ip);


// 1. Rate Limit toàn hệ thống
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Bạn gửi quá nhiều request. Vui lòng thử lại sau.",
    },
});

// 2. Rate Limit Auth
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skipFailedRequests: false,
    message: {
        success: false,
        message: "Quá nhiều lần thử. Vui lòng thử lại sau.",
    },
});

// 3. Rate Limit Booking
const bookingLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: userOrIpKey,
    message: {
        success: false,
        message: "Bạn thao tác quá nhanh.",
    },
});

// 4. Rate Limit giữ ghế
const seatHoldLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: userOrIpKey,
    message: {
        success: false,
        message: "Bạn giữ ghế quá nhiều lần.",
    },
});

export { globalLimiter, authLimiter, bookingLimiter, seatHoldLimiter };