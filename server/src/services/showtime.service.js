import mongoose from "mongoose";
import { calcEndTime } from "../models/showtime.model.js";
import BookingRepository from "../repositories/booking.repository.js";
import MovieRepository from "../repositories/movie.repository.js";
import RoomRepository from "../repositories/room.repository.js";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import TicketRepository from "../repositories/ticket.repository.js";
import VoucherRepository from "../repositories/voucher.repository.js";
import VoucherUsageRepository from "../repositories/voucherUsage.repository.js";
import ShowtimeSeatService from "./showtimeSeat.service.js";
import AppError from "../utils/AppError.js";

const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

const buildConflictError = (conflict) => {
  const err = new AppError("Phòng đã có suất chiếu trùng giờ", 409);
  err.conflict = conflict
    ? {
        id: conflict._id,
        movie: conflict.movieId?.title,
        startTime: conflict.startTime,
        endTime: conflict.endTime,
      }
    : null;
  return err;
};

const listShowtimes = async ({ movieId, roomId, date }) => {
  const now = new Date();
  const filter = { status: "scheduled", startTime: { $gte: now } };
  if (movieId) filter.movieId = movieId;
  if (roomId) filter.roomId = roomId;

  if (date) {
    const dayStart = new Date(`${date}T00:00:00.000+07:00`);
    if (Number.isNaN(dayStart.getTime())) {
      throw new AppError("Ngày lọc không hợp lệ", 400);
    }
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    filter.startTime = {
      $gte: new Date(Math.max(dayStart.getTime(), now.getTime())),
      $lt: dayEnd,
    };
  }

  return ShowtimeRepository.findScheduled(filter);
};

const getShowtime = async (showtimeId) => {
  if (!isObjectId(showtimeId)) {
    throw new AppError("Mã suất chiếu không hợp lệ", 400);
  }
  const showtime = await ShowtimeRepository.findByIdWithDetails(showtimeId);
  if (!showtime) {
    throw new AppError("Không tìm thấy suất chiếu", 404);
  }
  return showtime;
};

const getSeatMap = async ({ showtimeId, userId }) => {
  if (!isObjectId(showtimeId)) {
    throw new AppError("Mã suất chiếu không hợp lệ", 400);
  }
  const showtime = await ShowtimeRepository.findOpenById(showtimeId);
  if (!showtime) {
    throw new AppError("Không tìm thấy suất chiếu đang mở", 404);
  }

  return ShowtimeSeatService.getSeatMap({
    showtimeId: showtime.id,
    userId,
  });
};

const createShowtime = async ({ movieId, roomId, startTime, priceNormal, priceVip }) => {
  const start = new Date(startTime);
  if (Number.isNaN(start.getTime()) || start <= new Date()) {
    throw new AppError("Giờ chiếu phải ở tương lai", 400);
  }

  const [movie, room] = await Promise.all([
    MovieRepository.findActiveById(movieId),
    RoomRepository.findActiveById(roomId),
  ]);
  if (!movie || !room) {
    throw new AppError("Không tìm thấy phim hoặc phòng đang hoạt động", 404);
  }

  const endTime = calcEndTime(start, movie.duration);
  const session = await mongoose.startSession();
  let showtime;
  let conflict = null;

  try {
    await session.withTransaction(async () => {
      conflict = null;

      // Khóa mềm phòng để tránh 2 admin tạo trùng khoảng giờ cùng lúc
      await RoomRepository.touch(roomId, session);

      conflict = await ShowtimeRepository.findOverlapping({
        roomId,
        startTime: start,
        endTime,
        session,
      });
      if (conflict) return;

      showtime = await ShowtimeRepository.create(
        { movieId, roomId, startTime: start, endTime, priceNormal, priceVip },
        session
      );
      await ShowtimeSeatService.createSeatsForShowtime({ showtime, room, session });
    });
  } catch (err) {
    if (err.code === 11000) throw buildConflictError(null);
    throw err;
  } finally {
    await session.endSession();
  }

  if (conflict) throw buildConflictError(conflict);
  return showtime;
};

const updateShowtime = async ({ showtimeId, payload }) => {
  if (!isObjectId(showtimeId)) {
    throw new AppError("Mã suất chiếu không hợp lệ", 400);
  }

  const body = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
  const updates = {};
  for (const field of ["priceNormal", "priceVip"]) {
    if (body[field] !== undefined) {
      if (!Number.isFinite(body[field]) || body[field] <= 0) {
        throw new AppError(`${field} phải lớn hơn 0`, 400);
      }
      updates[field] = body[field];
    }
  }
  if (!Object.keys(updates).length) {
    throw new AppError("Cần cung cấp trường hợp lệ để cập nhật", 400);
  }

  const session = await mongoose.startSession();
  let showtime;
  try {
    await session.withTransaction(async () => {
      showtime = await ShowtimeRepository.updateScheduledById({
        showtimeId,
        updates,
        session,
      });
      if (!showtime) return;

      if (updates.priceNormal !== undefined) {
        await ShowtimeSeatRepository.updatePriceByType({
          showtimeId: showtime._id,
          seatType: "normal",
          price: updates.priceNormal,
          session,
        });
      }
      if (updates.priceVip !== undefined) {
        await ShowtimeSeatRepository.updatePriceByType({
          showtimeId: showtime._id,
          seatType: "vip",
          price: updates.priceVip,
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }

  if (!showtime) {
    throw new AppError("Không tìm thấy suất chiếu hoặc suất chiếu đã đóng", 404);
  }
  return showtime;
};

const cancelShowtime = async (showtimeId) => {
  if (!isObjectId(showtimeId)) {
    throw new AppError("Mã suất chiếu không hợp lệ", 400);
  }

  const session = await mongoose.startSession();
  let showtime;
  try {
    await session.withTransaction(async () => {
      showtime = await ShowtimeRepository.findById(showtimeId, session);
      if (!showtime) return;
      if (showtime.status === "cancelled") return;

      showtime.status = "cancelled";
      await showtime.save({ session });

      await ShowtimeSeatRepository.cancelByShowtime(showtime._id, session);

      const bookings = await BookingRepository.findActiveByShowtime(showtime._id, session);
      if (!bookings.length) return;

      const bookingIds = bookings.map((b) => b._id);
      const confirmedIds = bookings
        .filter((b) => b.status === "CONFIRMED")
        .map((b) => b._id);

      await BookingRepository.cancelManyByIds(bookingIds, session);
      if (!confirmedIds.length) return;

      await TicketRepository.cancelValidByBookingIds(confirmedIds, session);

      // Hoàn lượt dùng voucher cho các đơn đã CONFIRMED
      const usages = await VoucherUsageRepository.findByBookingIds(confirmedIds, session);
      const usageCounts = new Map();
      for (const usage of usages) {
        const id = usage.voucherId.toString();
        usageCounts.set(id, (usageCounts.get(id) || 0) + 1);
      }
      if (usages.length) {
        await VoucherUsageRepository.deleteByIds(
          usages.map(({ _id }) => _id),
          session
        );
      }
      for (const [voucherId, count] of usageCounts) {
        const result = await VoucherRepository.decrementUsage(voucherId, count, session);
        if (!result.modifiedCount) {
          throw new AppError(`Không thể đồng bộ lượt dùng voucher ${voucherId}`, 409);
        }
      }
    });
  } finally {
    await session.endSession();
  }

  if (!showtime) {
    throw new AppError("Không tìm thấy suất chiếu", 404);
  }
  return showtime;
};

const ShowtimeService = {
  listShowtimes,
  getShowtime,
  getSeatMap,
  createShowtime,
  updateShowtime,
  cancelShowtime,
};

export default ShowtimeService;