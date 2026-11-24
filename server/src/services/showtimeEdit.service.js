import Showtime, { calcEndTime } from "../models/showtime.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Booking from "../models/booking.model.js";

// Lỗi nghiệp vụ có mã HTTP; controller đọc status, message và extra (ví dụ conflict) để trả về cho client.
export class ShowtimeEditError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = "ShowtimeEditError";
    this.status = status;
    this.extra = extra;
  }
}

// "Đã có vé" = còn đơn đang giữ chỗ (PENDING) hoặc đã xác nhận (CONFIRMED)
const hasActiveBookings = (showtimeId) =>
  Booking.exists({ showtime_id: showtimeId, status: { $in: ["PENDING", "CONFIRMED"] } });

const conflictInfo = (c) => ({ id: c._id, movie: c.movieId?.title, startTime: c.startTime, endTime: c.endTime });

export const updateShowtime = async (id, changes) => {
  const showtime = await Showtime.findById(id);
  if (!showtime) throw new ShowtimeEditError(404, "Không tìm thấy suất chiếu");
  if (showtime.status === "cancelled") throw new ShowtimeEditError(409, "Suất chiếu đã hủy, không thể sửa");

  // Giá trị sau khi sửa (trường không gửi thì giữ nguyên)
  const next = {
    movieId: changes.movieId ?? String(showtime.movieId),
    roomId: changes.roomId ?? String(showtime.roomId),
    startTime: changes.startTime ? new Date(changes.startTime) : showtime.startTime,
  };
  const scheduleChanged =
    next.movieId !== String(showtime.movieId) ||
    next.roomId !== String(showtime.roomId) ||
    next.startTime.getTime() !== showtime.startTime.getTime();

  if (scheduleChanged) {
    if (await hasActiveBookings(showtime._id)) {
      throw new ShowtimeEditError(409, "Suất đã có vé, chỉ được sửa giá hoặc hủy suất");
    }

    const [movie, room] = await Promise.all([
      Movie.findOne({ _id: next.movieId, isActive: true }),
      Room.findOne({ _id: next.roomId, isActive: true }),
    ]);
    if (!movie || !room) throw new ShowtimeEditError(404, "Không tìm thấy phim hoặc phòng đang hoạt động");

    const endTime = calcEndTime(next.startTime, movie.duration);
    const conflict = await Showtime.findOne({
      _id: { $ne: showtime._id }, // loại trừ chính suất đang sửa
      roomId: next.roomId,
      status: "scheduled",
      startTime: { $lt: endTime },
      endTime: { $gt: next.startTime },
    }).populate("movieId", "title");
    if (conflict) {
      throw new ShowtimeEditError(409, "Phòng đã có suất chiếu trùng giờ", { conflict: conflictInfo(conflict) });
    }

    showtime.set({ movieId: next.movieId, roomId: next.roomId, startTime: next.startTime, endTime });
  }

  if (changes.priceNormal !== undefined) showtime.priceNormal = changes.priceNormal;
  if (changes.priceVip !== undefined) showtime.priceVip = changes.priceVip;

  try {
    await showtime.save(); // dùng save() để hook của model chạy
  } catch (err) {
    if (err.code === 11000) throw new ShowtimeEditError(409, "Phòng đã có suất chiếu trùng giờ"); // hai admin sửa cùng lúc
    throw err;
  }
  return showtime;
};