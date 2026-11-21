import crypto from "node:crypto";
import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema({
  ticketCode: {
    type: String,
    required: true,
    unique: true,
    default: () => crypto.randomBytes(12).toString("hex").toUpperCase(),
  },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
  seatLabel: { type: String, required: true, trim: true, uppercase: true },
  seatType: { type: String, required: true, enum: ["normal", "vip"] },
  price: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["valid", "used", "cancelled"], default: "valid" },
  usedAt: { type: Date, default: null },
}, { timestamps: true });

ticketSchema.index({ bookingId: 1, seatLabel: 1 }, { unique: true });
ticketSchema.index({ userId: 1, createdAt: -1 });
ticketSchema.index({ showtimeId: 1 });

export default mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);
