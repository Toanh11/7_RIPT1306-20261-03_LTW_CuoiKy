import crypto from "node:crypto";
import mongoose from "mongoose";

const comboSnapshotSchema = new mongoose.Schema({
  comboId: { type: mongoose.Schema.Types.ObjectId, ref: "Combo", required: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
}, { _id: false });

const bookingSchema = new mongoose.Schema({
  bookingCode: {
    type: String,
    required: true,
    default: () => `BK-${crypto.randomBytes(10).toString("hex").toUpperCase()}`,
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
  voucherId: { type: mongoose.Schema.Types.ObjectId, ref: "Voucher", default: null },
  voucherCode: { type: String, trim: true, uppercase: true, default: null },
  seatCount: { type: Number, required: true, min: 1, validate: Number.isInteger },
  combos: { type: [comboSnapshotSchema], default: [] },
  comboTotal: { type: Number, required: true, min: 0, default: 0 },
  subtotal: { type: Number, required: true, min: 0 },
  discountAmount: { type: Number, min: 0, default: 0 },
  totalPrice: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ["confirmed", "cancelled"],
    default: "confirmed",
    index: true,
  },
  cancelledAt: { type: Date, default: null },
}, { timestamps: true });

bookingSchema.index(
  { bookingCode: 1 },
  { unique: true, partialFilterExpression: { bookingCode: { $type: "string" } } },
);
bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ showtimeId: 1 });
bookingSchema.path("comboTotal").validate(function (value) {
  const total = this.combos.reduce((sum, combo) => sum + combo.price * combo.quantity, 0);
  return value === total;
}, "Tổng tiền combo không khớp chi tiết combo");
bookingSchema.path("discountAmount").validate(function (value) {
  return value <= this.subtotal;
}, "Tiền giảm giá không được vượt quá tạm tính");
bookingSchema.path("totalPrice").validate(function (value) {
  return value === this.subtotal - (this.discountAmount || 0);
}, "Tổng tiền phải bằng tạm tính trừ tiền giảm giá");

export default mongoose.models.Booking || mongoose.model("Booking", bookingSchema);
