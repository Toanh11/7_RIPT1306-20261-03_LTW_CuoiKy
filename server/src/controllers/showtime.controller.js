import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime, { calcEndTime } from "../models/showtime.model.js";
import Ticket from "../models/ticket.model.js";
import Voucher from "../models/voucher.model.js";
import VoucherUsage from "../models/voucherUsage.model.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";

const isObjectId = (value) => /^[a-f\d]{24}$/i.test(value);

const listShowtimes = async (req, res) => {
  const { movieId, roomId, date } = req.validated?.query ?? req.query;
  const now = new Date();
  const filter = { status: "scheduled", startTime: { $gte: now } };
  if (movieId) filter.movieId = movieId;
  if (roomId) filter.roomId = roomId;

  if (date) {
    // Ngày lọc theo giờ Việt Nam (UTC+7), không phụ thuộc múi giờ phía admin
    const dayStart = new Date(`${date}T00:00:00.000+07:00`);
    if (Number.isNaN(dayStart.getTime())) {
      return res.status(400).json({ message: "Ngày lọc không hợp lệ" });
    }
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    filter.startTime = { $gte: new Date(Math.max(dayStart.getTime(), now.getTime())), $lt: dayEnd };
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
  }).select("_id");
  if (!showtime) return res.status(404).json({ message: "Không tìm thấy suất chiếu đang mở" });

  const data = await ShowtimeSeatService.getSeatMap({
    showtimeId: showtime.id,
    userId: req.user?._id,
  });
  return res.status(200).json({ success: true, data });
};

const createShowtime = async (req, res) => {
  const { movieId, roomId, startTime, priceNormal, priceVip } = req.body;
  const start = new Date(startTime);

  if (Number.isNaN(start.getTime()) || start <= new Date()) {
    return res.status(400).json({ message: "Giờ chiếu phải ở tương lai" });
  }

  const [movie, room] = await Promise.all([
    Movie.findOne({ _id: movieId, isActive: true }),
    Room.findOne({ _id: roomId, isActive: true }),
  ]);
  if (!movie || !room) {
    return res.status(404).json({ message: "Không tìm thấy phim hoặc phòng đang hoạt động" });
  }

  const endTime = calcEndTime(start, movie.duration);

  const conflictResponse = (c) =>
    res.status(409).json({
      message: "Phòng đã có suất chiếu trùng giờ",
      conflict: c && { id: c._id, movie: c.movieId?.title, startTime: c.startTime, endTime: c.endTime },
    });

  const session = await mongoose.startSession();
  let showtime;
  let conflict = null;

  try {
    await session.withTransaction(async () => {
      conflict = null; // transaction có thể được chạy lại

      // "Khóa mềm" phòng: 2 admin cùng tạo suất cho 1 phòng sẽ xung đột ghi,
      // một bên phải chạy lại và thấy suất của bên kia. Index unique chỉ chặn
      // trùng giờ bắt đầu y hệt, không chặn các khoảng giờ chồng lấn.
      await Room.updateOne({ _id: roomId }, { $set: { updatedAt: new Date() } }, { session });

      conflict = await Showtime.findOne({
        roomId,
        status: "scheduled",
        startTime: { $lt: endTime },
        endTime: { $gt: start },
      }).populate("movieId", "title").session(session);
      if (conflict) return;

      [showtime] = await Showtime.create(
        [{ movieId, roomId, startTime: start, endTime, priceNormal, priceVip }],
        { session },
      );
      await ShowtimeSeatService.createSeatsForShowtime({ showtime, room, session });
    });
  } catch (err) {
    if (err.code === 11000) return conflictResponse(null);
    throw err;
  } finally {
    await session.endSession();
  }

  if (conflict) return conflictResponse(conflict);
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

  const session = await mongoose.startSession();
  let showtime;
  try {
    await session.withTransaction(async () => {
      // Chỉ sửa suất đang mở bán và chưa chiếu
      showtime = await Showtime.findOneAndUpdate(
        { _id: req.params.id, status: "scheduled", startTime: { $gt: new Date() } },
        updates,
        { new: true, runValidators: true, session },
      );
      if (!showtime) return;

      if (updates.priceNormal !== undefined) {
        await ShowtimeSeatRepository.updatePriceByType({
          showtimeId: showtime._id, seatType: "normal", price: updates.priceNormal, session,
        });
      }
      if (updates.priceVip !== undefined) {
        await ShowtimeSeatRepository.updatePriceByType({
          showtimeId: showtime._id, seatType: "vip", price: updates.priceVip, session,
        });
      }
    });
  } finally {
    await session.endSession();
  }

  if (!showtime) {
    return res.status(404).json({ message: "Không tìm thấy suất chiếu hoặc suất chiếu đã đóng" });
  }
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

      showtime.status = "cancelled";
      await showtime.save({ session });

      // Ghế: hủy hết, không ai giữ hay đặt được nữa
      await ShowtimeSeatRepository.cancelByShowtime(showtime._id, session);

      // Booking còn hiệu lực
      const bookings = await Booking.find({
        showtime_id: showtime._id,
        status: { $in: ["PENDING", "CONFIRMED"] },
      }).select("_id status").session(session);
      if (!bookings.length) return;

      const bookingIds = bookings.map((b) => b._id);
      const confirmedIds = bookings.filter((b) => b.status === "CONFIRMED").map((b) => b._id);

      await Booking.updateMany(
        { _id: { $in: bookingIds } },
        { $set: { status: "CANCELLED", cancelled_at: new Date() } },
        { session },
      );
      if (!confirmedIds.length) return;

      await Ticket.updateMany(
        { bookingId: { $in: confirmedIds }, status: "valid" },
        { $set: { status: "cancelled" } },
        { session },
      );

      // Hoàn lượt dùng voucher: chỉ booking CONFIRMED mới có VoucherUsage
      const usages = await VoucherUsage.find({ bookingId: { $in: confirmedIds } })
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