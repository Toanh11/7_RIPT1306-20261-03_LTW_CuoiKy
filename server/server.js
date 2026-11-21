import app from './app.js';
import connect from "./config/database.config.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        if (!(process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET)) {
            throw new Error("Missing ACCESS_TOKEN_SECRET environment variable");
        }
        if (!process.env.REFRESH_TOKEN_SECRET) {
            throw new Error("Missing REFRESH_TOKEN_SECRET environment variable");
        }

        await connect();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

startServer();