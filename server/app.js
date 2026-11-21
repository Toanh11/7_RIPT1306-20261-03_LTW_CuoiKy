import dotenv from "dotenv";
dotenv.config();
import express from "express";
import logger from "./src/middlewares/logger.js";
import notFound from "./src/middlewares/notFound.js";
import errorHandler from "./src/middlewares/errorHandler.js";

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