import rateLimit, { ipKeyGenerator } from "express-rate-limit";

const ipKey = (req) => `ip:${ipKeyGenerator(req.ip)}`;

// Theo user nếu đã xác thực, không có thì mới dùng IP làm dự phòng
const userKey = (req) => (req.user?._id ? `user:${req.user._id}` : ipKey(req));

const createLimiter = ({ windowMs, limit, message, keyGenerator = ipKey }) =>
    rateLimit({
        windowMs,
        limit,
        keyGenerator,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message },
    });

// Theo IP: chạy trước xác thực
const globalLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    message: "Bạn gửi quá nhiều request. Vui lòng thử lại sau.",
});

// Theo IP: chưa có user lúc đăng nhập/đăng ký
const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    message: "Quá nhiều lần thử. Vui lòng thử lại sau.",
});

// Theo USER: mọi thao tác booking
const bookingLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: userKey,
    message: "Bạn thao tác quá nhanh, vui lòng thử lại sau.",
});

// Theo USER: giữ ghế
const seatHoldLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 10,
    keyGenerator: userKey,
    message: "Bạn giữ ghế quá nhiều lần, vui lòng thử lại sau.",
});

// Theo user nếu có token, không thì theo IP: sơ đồ ghế
const seatMapLimiter = createLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: userKey,
    message: "Bạn tải sơ đồ ghế quá nhiều lần.",
});

export { globalLimiter, authLimiter, bookingLimiter, seatHoldLimiter, seatMapLimiter };