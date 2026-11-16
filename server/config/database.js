import mongoose from "mongoose";

const connect = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("Kết nối Database thành công!");
    } 
    catch (error) {
        console.error("Lỗi kết nối Database:", error.message);
    }
};

export default connect;
