import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime from "../models/showtime.model.js";
import ShowtimeSeat from "../models/showtimeSeat.model.js";
import Ticket from "../models/ticket.model.js";
import Voucher from "../models/voucher.model.js";
import VoucherUsage from "../models/voucherUsage.model.js";

const isObjectId = (value) => /^[a-f\d]{24}$/i.test(value);

const rowLabel = (row) => {
  let value = row;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
};

const listShowtimes = async (req, res) => {
  const now = new Date();
  const filter = { status: "scheduled", startTime: { $gte: now } };
  for (const field of ["movieId", "roomId"]) {
    if (typeof req.query[field] === "string" && isObjectId(req.query[field])) {
      filter[field] = req.query[field];
    }
  }
  if (typeof req.query.date === "string") {
    const date = new Date(req.query.date);
    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({ message: "Ngày lọc không hợp lệ" });
    }
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    filter.startTime = { $gte: new Date(Math.max(start.getTime(), now.getTime())), $lt: end };
  }
  const showtimes = await Showtime.find(filter)
    .populate("movieId", "title posterUrl duration genre")
    .populate("roomId", "name rows seatsPerRow vipRows")
    .sort({ startTime: 1 });
  return res.status(200).json({ showtimes });
};

const getShowtime = async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({ message: "Mã suất chiếu không hợp lệ" });
  }
  const showtime = await Showtime.findById(req.params.id)
    .populate("movieId", "title posterUrl duration genre")
    .populate("roomId", "name rows seatsPerRow vipRows");
  if (!showtime) return res.status(404).json({ message: "Không tìm thấy suất chiếu" });
  return res.status(200).json({ showtime });
};

const getSeatMap = async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({ message: "Mã suất chiếu không hợp lệ" });
  }
  const showtime = await Showtime.findOne({
    _id: req.params.id,
    status: "scheduled",
    startTime: { $gt: new Date() },
  })
    .populate("roomId", "name rows seatsPerRow vipRows");
  if (!showtime) return res.status(404).json({ message: "Không tìm thấy suất chiếu đang mở" });

  const now = new Date();
  const occupiedSeats = await ShowtimeSeat.find({
    showtimeId: showtime.id,
    $or: [
      { status: "confirmed" },
      { status: "held", holdExpiresAt: { $gt: now } },
    ],
  }).select("seatLabel status -_id").lean();
  const occupied = new Map(occupiedSeats.map((seat) => [seat.seatLabel, seat.status]));
  const vipRows = new Set(showtime.roomId.vipRows);
  const seats = [];

  for (let row = 1; row <= showtime.roomId.rows; row += 1) {
    for (let column = 1; column <= showtime.roomId.seatsPerRow; column += 1) {
      const seatLabel = `${rowLabel(row)}${column}`;
      seats.push({
        seatLabel,
        seatType: vipRows.has(row) ? "vip" : "normal",
        price: vipRows.has(row) ? showtime.priceVip : showtime.priceNormal,
        status: occupied.get(seatLabel) || "available",
      });
    }
  }
  return res.status(200).json({ showtimeId: showtime.id, seats });
};

const createShowtime = async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const { movieId, roomId, startTime, priceNormal, priceVip } = body;
  if (
    !isObjectId(movieId)
    || !isObjectId(roomId)
    || typeof startTime !== "string"
    || !Number.isFinite(priceNormal)
    || !Number.isFinite(priceVip)
    || priceNormal <= 0
    || priceVip <= 0
  ) {
    return res.status(400).json({ message: "Thông tin suất chiếu không hợp lệ" });
  }

  const start = new Date(startTime);
  if (!Number.isFinite(start.getTime()) || start <= new Date()) {
    return res.status(400).json({ message: "Giờ bắt đầu suất chiếu phải ở tương lai" });
  }
  const [movie, room] = await Promise.all([
    Movie.findOne({ _id: movieId, isActive: true }),
    Room.findOne({ _id: roomId, isActive: true }),
  ]);
  if (!movie || !room) {
    return res.status(404).json({ message: "Không tìm thấy phim hoặc phòng đang hoạt động" });
  }

  const endTime = new Date(start.getTime() + movie.duration * 60_000);
  const conflict = await Showtime.exists({
    roomId,
    status: "scheduled",
    startTime: { $lt: endTime },
    endTime: { $gt: start },
  });
  if (conflict) return res.status(409).json({ message: "Phòng đã có suất chiếu trùng giờ" });

  const showtime = await Showtime.create({
    movieId,
    roomId,
    startTime: start,
    endTime,
    priceNormal,
    priceVip,
  });
  return res.status(201).json({ message: "Tạo suất chiếu thành công", showtime });
};

const updateShowtime = async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({ message: "Mã suất chiếu không hợp lệ" });
  }
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const updates = {};
  for (const field of ["priceNormal", "priceVip"]) {
    if (body[field] !== undefined) {
      if (!Number.isFinite(body[field]) || body[field] <= 0) {
        return res.status(400).json({ message: `${field} phải lớn hơn 0` });
      }
      updates[field] = body[field];
    }
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "Cần cung cấp trường hợp lệ để cập nhật" });
  }
  const showtime = await Showtime.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!showtime) return res.status(404).json({ message: "Không tìm thấy suất chiếu" });
  return res.status(200).json({ message: "Cập nhật suất chiếu thành công", showtime });
};

const cancelShowtime = async (req, res) => {
  if (!isObjectId(req.params.id)) {
    return res.status(400).json({ message: "Mã suất chiếu không hợp lệ" });
  }
  const session = await mongoose.startSession();
  let showtime;
  try {
    await session.withTransaction(async () => {
      showtime = await Showtime.findById(req.params.id).session(session);
      if (!showtime) return;
      if (showtime.status === "cancelled") return;

      const bookingIds = await Booking.distinct("_id", {
        showtimeId: showtime._id,
        status: "confirmed",
      }).session(session);
      const now = new Date();
      showtime.status = "cancelled";
      await showtime.save({ session });

      if (!bookingIds.length) return;
      await Booking.updateMany(
        { _id: { $in: bookingIds }, status: "confirmed" },
        { $set: { status: "cancelled", cancelledAt: now } },
        { session },
      );
      await Ticket.updateMany(
        { bookingId: { $in: bookingIds }, status: "valid" },
        { $set: { status: "cancelled" } },
        { session },
      );
      await ShowtimeSeat.updateMany(
        { showtimeId: showtime._id, status: { $in: ["held", "confirmed"] } },
        { $set: { status: "cancelled" } },
        { session },
      );

      const usages = await VoucherUsage.find({ bookingId: { $in: bookingIds } })
        .select("voucherId")
        .session(session);
      const usageCounts = new Map();
      for (const usage of usages) {
        const id = usage.voucherId.toString();
        usageCounts.set(id, (usageCounts.get(id) || 0) + 1);
      }
      if (usages.length) {
        await VoucherUsage.deleteMany({ _id: { $in: usages.map(({ _id }) => _id) } }, { session });
      }
      for (const [voucherId, count] of usageCounts) {
        const result = await Voucher.updateOne(
          { _id: voucherId, usedCount: { $gte: count } },
          { $inc: { usedCount: -count } },
          { session },
        );
        if (!result.modifiedCount) {
          throw new Error(`Không thể đồng bộ lượt dùng voucher ${voucherId}`);
        }
      }
    });
  } finally {
    await session.endSession();
  }
  if (!showtime) return res.status(404).json({ message: "Không tìm thấy suất chiếu" });
  return res.status(200).json({ message: "Đã hủy suất chiếu", showtime });
};

export {
  cancelShowtime,
  createShowtime,
  getSeatMap,
  getShowtime,
  listShowtimes,
  updateShowtime,
};
