import mongoose from "mongoose";

const bookingComboSchema = new mongoose.Schema(
    {
        combo_id: { type: mongoose.Schema.Types.ObjectId, ref: "Combo", required: true },
        name: { type: String, required: true },          // snapshot tên
        price: { type: Number, required: true, min: 0 }, // snapshot đơn giá
        quantity: { type: Number, required: true, min: 1 },
    },
    { _id: false }
);

const bookingSchema = new mongoose.Schema(
    {
        user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        showtime_id: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },

        // Tiền vé (tổng giá ghế)
        ticket_amount: { type: Number, required: true, min: 0 },

        // Combo
        combos: { type: [bookingComboSchema], default: [] },
        combo_amount: { type: Number, default: 0, min: 0 },

        // Voucher (snapshot lúc áp)
        voucher_id: { type: mongoose.Schema.Types.ObjectId, ref: "Voucher", default: null },
        voucher_code: { type: String, default: null },
        discount_amount: { type: Number, default: 0, min: 0 },

        // total = ticket_amount + combo_amount - discount_amount
        total_amount: { type: Number, required: true, min: 0 },

        status: {
            type: String,
            enum: ["PENDING", "CONFIRMED", "CANCELLED"],
            default: "PENDING",
        },
        cancelled_at: { type: Date, default: null },
    },
    { timestamps: true }
);

bookingSchema.index({ status: 1, createdAt: 1 });      // job dọn booking hết hạn
bookingSchema.index({ showtime_id: 1, status: 1 });    // hủy suất chiếu
bookingSchema.index({ user_id: 1, createdAt: -1 });    // lịch sử đặt vé

const booking = mongoose.model("Booking", bookingSchema);

export default booking;