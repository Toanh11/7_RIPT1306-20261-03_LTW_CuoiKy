import mongoose from "mongoose";

const showtimeSeatSchema = new mongoose.Schema(
    {
        showtime_id: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
        room_id: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
        seat_id: { type: mongoose.Schema.Types.ObjectId, required: true },

        seat_number: { type: String, required: true },
        seat_type: { type: String, enum: ["normal", "vip"], default: "normal" },
        seat_row: { type: Number, required: true }, // dùng để sắp xếp / vẽ sơ đồ
        seat_col: { type: Number, required: true },

        price: { type: Number, required: true },

        status: {
            type: String,
            enum: ["AVAILABLE", "LOCKED", "BOOKED", "CANCELLED"],
            default: "AVAILABLE",
        },

        locked_by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        locked_until: { type: Date, default: null },
        booking_id: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null },
    },
    { timestamps: true, collection: "showtime_seats" }
);

// Một ghế chỉ có một document trong một suất chiếu
showtimeSeatSchema.index({ showtime_id: 1, seat_id: 1 }, { unique: true });
showtimeSeatSchema.index({ showtime_id: 1, seat_number: 1 }, { unique: true });

// Phục vụ job dọn ghế hết hạn: chỉ index các ghế đang LOCKED
showtimeSeatSchema.index({ locked_until: 1 }, { partialFilterExpression: { status: "LOCKED" } });
showtimeSeatSchema.index({ booking_id: 1 });

const showtimeSeat = mongoose.model("ShowtimeSeat", showtimeSeatSchema);

export default showtimeSeat;
