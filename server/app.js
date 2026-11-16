import dotenv from "dotenv";
dotenv.config();
import express from "express";
import logger from "./middleware/logger.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

// Middleware
app.use(express.json({ limit: "10kb" }));
app.use((req, res, next) => {
    console.log("Request received:", req.method, req.url);
    next();
});

// Logger
app.use(logger);

// Middleware 404
app.use(notFound);

// Middleware xử lý lỗi
app.use(errorHandler);

export default app;