import app from './app.js';
import connect from "./src/config/database.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connect();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } 
    catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

startServer();