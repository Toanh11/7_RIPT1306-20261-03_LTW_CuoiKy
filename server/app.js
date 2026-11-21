import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import movieRoutes from "./routes/movie.routes.js";
import roomRoutes from "./routes/room.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import couponRoutes from "./routes/coupon.routes.js";
import comboRoutes from "./routes/combo.routes.js";
import showtimeRoutes from "./routes/showtime.routes.js";
import logger from "./middleware/logger.middleware.js";
import notFound from "./middleware/notFound.middleware.js";
import errorHandler from "./middleware/errorHandler.middleware.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }
        const error = new Error("Origin is not allowed by CORS");
        error.status = 403;
        callback(error);
    },
}));
app.use(express.json({ limit: "10kb" }));
app.use(logger);

app.get("/api/health", (req, res) => {
    console.log("Thành công");
    res.status(200).json({ status: "ok", message: "Thành công" });
});
app.use("/api/auth", authRoutes);
app.use("/api/movies", movieRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/vouchers", couponRoutes);
app.use("/api/combos", comboRoutes);
app.use("/api/showtimes", showtimeRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;