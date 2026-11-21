import mongoose from "mongoose";

const connect = async () => {
    const uri = process.env.MONGO_URL || process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("Missing MONGO_URL (or MONGO_URI/MONGODB_URI) environment variable");
    }

    await mongoose.connect(uri);
    console.log("Kết nối Database thành công!");
};

export default connect;
