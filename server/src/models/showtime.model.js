import mongoose from "mongoose";

const showtimeSchema = new mongoose.Schema({
  movieId: { type: mongoose.Schema.Types.ObjectId, ref: "Movie", required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  priceNormal: { type: Number, required: true, min: 1 },
  priceVip: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["scheduled", "cancelled"], default: "scheduled" },
}, { timestamps: true });

showtimeSchema.path("endTime").validate(function (value) {
  return value > this.startTime;
}, "Giờ kết thúc phải sau giờ bắt đầu");
showtimeSchema.index({ roomId: 1, startTime: 1 }, { unique: true });
showtimeSchema.index({ movieId: 1, startTime: 1 });

export default mongoose.models.Showtime || mongoose.model("Showtime", showtimeSchema);
