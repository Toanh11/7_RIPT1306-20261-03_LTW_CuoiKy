import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import routes from "./src/routes/index.route.js";
import logger from "./src/middlewares/logger.js";
import notFound from "./src/middlewares/notFound.js";
import errorHandler from "./src/middlewares/errorHandler.js";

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
app.use((req, res, next) => {
    console.log("Request received:", req.method, req.url);
    next();
});

// Logger
app.use(logger);

// Route
routes(app);

// Middleware 404
app.use(notFound);

// Middleware xử lý lỗi
app.use(errorHandler);

export default app;