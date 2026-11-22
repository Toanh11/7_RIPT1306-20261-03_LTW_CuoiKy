import mongoose from "mongoose";

const showtimeSeatSchema = new mongoose.Schema(
    {
        showtime_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Showtime",
            required: true,
        },

        room_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true,
        },

        seat_id: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
        },

        seat_number: {
            type: String,
            required: true,
        },

        price: {
            type: Number,
            required: true,
        },

        status: {
            type: String,
            enum: ["AVAILABLE", "LOCKED", "BOOKED"],
            default: "AVAILABLE",
        },

        locked_by: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        locked_until: {
            type: Date,
            default: null,
        },

        booking_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Một ghế chỉ có một document trong một suất chiếu
showtimeSeatSchema.index(
    {
        showtime_id: 1,
        seat_id: 1,
    },
    {
        unique: true,
    }
);

showtimeSeatSchema.index({ booking_id: 1 });

const showtimeSeat = mongoose.model("ShowtimeSeat", showtimeSeatSchema);

export default showtimeSeat;
