import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
    {
        user_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        showtime_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Showtime",
            required: true,
        },

        total_amount: {
            type: Number,
            required: true,
        },

        status: {
            type: String,
            enum: ["PENDING", "CONFIRMED", "CANCELLED"],
            default: "PENDING",
        },
    },
    {
        timestamps: true,
    }
);

const booking = mongoose.model("Booking", bookingSchema);

export default booking;
