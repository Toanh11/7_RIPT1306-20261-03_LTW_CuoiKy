const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    let status = err.status || err.statusCode || 500;
    let message = status >= 500 ? "Lỗi server nội bộ" : err.message;

    if (err.name === "ValidationError") {
        status = 400;
        message = err.message;
    } else if (err.name === "CastError") {
        status = 400;
        message = "Dữ liệu định danh không hợp lệ";
    } else if (err.code === 11000) {
        status = 409;
        message = "Dữ liệu đã tồn tại";
    }

    if (status >= 500) {
        console.error("Lỗi server:", err);
    }
    return res.status(status).json({ success: false, message: message || "Yêu cầu không hợp lệ" });
};

export default errorHandler;
