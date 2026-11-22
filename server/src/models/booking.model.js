import crypto from "node:crypto";
import mongoose from "mongoose";

const comboSchema = new mongoose.Schema({
  comboId: { type: mongoose.Schema.Types.ObjectId, ref: "Combo", required: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
}, { _id: false });

const bookingSchema = new mongoose.Schema({
  bookingCode: {
    type: String,
    required: true,
    unique: true,
    default: () => `BK-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
  voucherId: { type: mongoose.Schema.Types.ObjectId, ref: "Voucher", default: null },
  voucherCode: { type: String, default: null },
  seatCount: { type: Number, required: true, min: 1, validate: Number.isInteger },
  combos: { type: [comboSchema], default: [] },
  comboTotal: { type: Number, min: 0, default: 0 },
  subtotal: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, min: 0, default: 0 },
  totalPrice: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed" },
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

bookingSchema.path("totalPrice").validate(function (value) {
  return Math.abs(value - (this.subtotal - this.discountAmount)) < 0.01;
}, "Tổng tiền phải bằng tạm tính trừ đi số tiền giảm giá");

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ showtimeId: 1, status: 1 });

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
