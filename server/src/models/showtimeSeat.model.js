import mongoose from "mongoose";

const showtimeSeatSchema = new mongoose.Schema({
  showtimeId: { type: mongoose.Schema.Types.ObjectId, ref: "Showtime", required: true },
  seatLabel: { type: String, required: true, trim: true, uppercase: true },
  status: {
    type: String,
    enum: ["held", "confirmed", "cancelled"],
    default: "held",
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null },
  holdExpiresAt: { type: Date, default: null },
}, { timestamps: true, collection: "showtime_seats" });

showtimeSeatSchema.index({ showtimeId: 1, seatLabel: 1 }, { unique: true });
showtimeSeatSchema.index({ showtimeId: 1, status: 1, holdExpiresAt: 1 });

export default mongoose.models.ShowtimeSeat
  || mongoose.model("ShowtimeSeat", showtimeSeatSchema);
