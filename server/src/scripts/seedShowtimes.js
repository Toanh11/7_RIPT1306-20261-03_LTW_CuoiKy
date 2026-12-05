import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime, { calcEndTime } from "../models/showtime.model.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import ShowtimeSeat from "../models/showtimeSeat.model.js";
import Booking from "../models/booking.model.js";

const DAYS = 7; // số ngày tạo, bắt đầu từ NGÀY MAI (giờ Việt Nam)
const SLOT_HOURS = [10, 13, 16, 19, 22]; // giờ bắt đầu (giờ VN), cách nhau 3 tiếng
const BASE_PRICE = 80000;
const EVENING_EXTRA = 10000; // suất từ 16h trở đi
const WEEKEND_EXTRA = 10000; // thứ Bảy, Chủ nhật
const VIP_EXTRA = 30000; // ghế VIP = ghế thường + 30.000
const DAY_MS = 24 * 60 * 60 * 1000;

const vnDate = (offsetDays) =>
  new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY_MS).toISOString().slice(0, 10);

// Suất chiếu nào chưa có ghế (do tạo bằng Showtime.create) thì sinh ghế bổ sung
const ensureSeats = async (showtime, room) => {
  const existing = await ShowtimeSeatRepository.findSeatsByShowtime(showtime._id);
  if (existing.length > 0) return false;
  await ShowtimeSeatService.createSeatsForShowtime({ showtime, room });
  return true;
};

// Chỉ phim "Đang chiếu" mới có suất; phim "Sắp chiếu" thì không có suất nào.
// keepStatus = true: không đổi trạng thái phim nào (mặc định đổi, xem bên dưới).
export const seedShowtimes = async ({ keepStatus = process.argv.includes("--keep-status") } = {}) => {
  const rooms = await Room.find({ isActive: true }).sort({ _id: 1 });
  const allNow = await Movie.find({ isActive: true, status: "nowShowing" }).sort({ releaseDate: -1, _id: 1 });

  if (!allNow.length || !rooms.length) {
    console.log("Chưa có phim đang chiếu hoặc phòng. Hãy chạy seed phim và phòng trước (TV2-28).");
    return { created: 0, skipped: 0, seatsFilled: 0 };
  }

  // Số phim đang chiếu tối đa = số suất mỗi ngày, để phim nào cũng có suất (mỗi ngày ít nhất 1 suất)
  const maxNow = rooms.length * SLOT_HOURS.length;
  const movies = allNow.slice(0, maxNow);
  const extra = allNow.slice(maxNow); // phim đang chiếu nhưng không còn chỗ xếp suất

  let created = 0;
  let skipped = 0;
  let seatsFilled = 0;

  const slotFor = (day, hour) => {
    const date = vnDate(day);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật, 6 = thứ Bảy
    const start = new Date(`${date}T${String(hour).padStart(2, "0")}:00:00+07:00`);
    const priceNormal = BASE_PRICE + (hour >= 16 ? EVENING_EXTRA : 0) + (weekday === 0 || weekday === 6 ? WEEKEND_EXTRA : 0);
    return { start, priceNormal };
  };

  // Tạo một suất nếu phòng còn trống đúng khung giờ đó; trả về true nếu tạo được
  const tryCreate = async (movie, room, day, hour) => {
    const { start, priceNormal } = slotFor(day, hour);
    const end = calcEndTime(start, movie.duration);
    const overlap = await Showtime.exists({
      roomId: room._id,
      status: "scheduled",
      startTime: { $lt: end },
      endTime: { $gt: start },
    });
    if (overlap) return false;

    const showtime = await Showtime.create({
      movieId: movie._id,
      roomId: room._id,
      startTime: start,
      endTime: end,
      priceNormal,
      priceVip: priceNormal + VIP_EXTRA,
    });
    await ShowtimeSeatService.createSeatsForShowtime({ showtime, room });
    return true;
  };

  // 1. Xếp xoay vòng các phim đang chiếu vào mọi khung giờ của 7 ngày tới
  let pick = 0;
  for (let day = 1; day <= DAYS; day += 1) {
    for (const room of rooms) {
      for (const hour of SLOT_HOURS) {
        const movie = movies[pick % movies.length];
        pick += 1;
        if (await tryCreate(movie, room, day, hour)) created += 1;
        else skipped += 1;
      }
    }
  }

  // 2. Phim đang chiếu nào vẫn chưa có suất sắp tới (khung giờ bị chiếm từ lần seed trước) thì tìm chỗ trống để xếp
  const upcomingFilter = { status: "scheduled", startTime: { $gt: new Date() } };
  const withoutShowtime = [];
  for (const movie of movies) {
    if (await Showtime.exists({ ...upcomingFilter, movieId: movie._id })) continue;
    let placed = false;
    for (let day = 1; day <= DAYS && !placed; day += 1) {
      for (const room of rooms) {
        for (const hour of SLOT_HOURS) {
          if (await tryCreate(movie, room, day, hour)) {
            created += 1;
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }
    if (!placed) withoutShowtime.push(movie.title);
  }

  // 3. Phim "Sắp chiếu" không được có suất: gỡ suất sắp tới chưa có đơn đặt
  const comingIds = (await Movie.find({ status: "comingSoon" }).select("_id").lean()).map((m) => m._id);
  let removed = 0;
  if (comingIds.length) {
    const stale = await Showtime.find({ ...upcomingFilter, movieId: { $in: comingIds } }).select("_id").lean();
    for (const { _id } of stale) {
      if (await Booking.exists({ showtimeId: _id })) continue; // đã có người đặt thì giữ lại
      await ShowtimeSeat.deleteMany({ showtimeId: _id });
      await Showtime.deleteOne({ _id });
      removed += 1;
    }
  }

  // 4. Phim đang chiếu nhưng không xếp được suất: chuyển sang "Sắp chiếu" để tab Đang chiếu luôn có suất
  let demoted = 0;
  if (!keepStatus) {
    const noShowtime = [];
    for (const movie of extra) {
      if (!(await Showtime.exists({ ...upcomingFilter, movieId: movie._id }))) noShowtime.push(movie._id);
    }
    if (noShowtime.length) {
      const result = await Movie.updateMany({ _id: { $in: noShowtime } }, { $set: { status: "comingSoon" } });
      demoted = result.modifiedCount;
    }
  }

  // 5. Bổ sung ghế cho các suất đã tạo trước đó nhưng chưa có sơ đồ ghế
  const roomById = new Map(rooms.map((room) => [String(room._id), room]));
  const upcoming = await Showtime.find(upcomingFilter);
  for (const showtime of upcoming) {
    const room = roomById.get(String(showtime.roomId));
    if (room && (await ensureSeats(showtime, room))) seatsFilled += 1;
  }

  console.log(
    `Seed suất chiếu: tạo ${created}, bỏ qua ${skipped}, bổ sung ghế ${seatsFilled} suất cũ; ` +
      `gỡ ${removed} suất của phim Sắp chiếu, chuyển ${demoted} phim sang Sắp chiếu.`
  );
  if (withoutShowtime.length) console.log("Phim đang chiếu chưa xếp được suất:", withoutShowtime.join(", "));
  return { created, skipped, seatsFilled, removed, demoted };
};

if (path.resolve(process.argv[1] ?? "") === path.resolve(fileURLToPath(import.meta.url))) {
  await mongoose.connect(process.env.MONGO_URI ?? process.env.MONGODB_URI);
  try {
    await seedShowtimes();
  } finally {
    await mongoose.disconnect();
  }
}