import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connect from "../config/database.config.js";
import User from "../models/user.model.js";
import Movie from "../models/movie.model.js";
import Room from "../models/room.model.js";
import Showtime from "../models/showtime.model.js";
import Combo from "../models/combo.model.js";

const userSeeds = [
  { role: "admin", email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD, name: "Quản trị viên" },
  { role: "member", email: process.env.SEED_MEMBER_1_EMAIL, password: process.env.SEED_MEMBER_1_PASSWORD, name: "Thành viên 1" },
  { role: "member", email: process.env.SEED_MEMBER_2_EMAIL, password: process.env.SEED_MEMBER_2_PASSWORD, name: "Thành viên 2" },
];

const movies = [
  { title: "Hành Trình Ánh Sao", description: "Một phi hành gia trẻ tìm đường trở về nhà sau chuyến thám hiểm xa.", genre: ["Khoa học viễn tưởng", "Phiêu lưu"], duration: 124, releaseDate: new Date("2026-03-20"), status: "nowShowing" },
  { title: "Mùa Hè Cuối Phố", description: "Những người bạn gặp lại nhau trong mùa hè trước khi mỗi người đi một ngả.", genre: ["Tâm lý", "Tình cảm"], duration: 108, releaseDate: new Date("2026-04-10"), status: "nowShowing" },
  { title: "Bí Ẩn Nhà Ga Cũ", description: "Một nhóm bạn lần theo dấu vết kỳ lạ tại nhà ga đã ngừng hoạt động.", genre: ["Bí ẩn", "Phiêu lưu"], duration: 116, releaseDate: new Date("2026-05-01"), status: "nowShowing" },
  { title: "Đội Cứu Hộ Bình Minh", description: "Đội cứu hộ địa phương chạy đua với thời gian để bảo vệ thị trấn ven biển.", genre: ["Hành động", "Gia đình"], duration: 101, releaseDate: new Date("2026-06-15"), status: "comingSoon" },
  { title: "Khu Vườn Trên Mây", description: "Một cô bé khám phá khu vườn bí mật và học cách chăm sóc những điều mình yêu quý.", genre: ["Gia đình", "Kỳ ảo"], duration: 95, releaseDate: new Date("2026-07-12"), status: "comingSoon" },
  { title: "Ngày Mai Rực Rỡ", description: "Một nhạc sĩ trẻ tìm lại cảm hứng bằng cách trở về quê nhà.", genre: ["Âm nhạc", "Tâm lý"], duration: 112, releaseDate: new Date("2026-08-05"), status: "comingSoon" },
];

const rooms = [
  { name: "Phòng 1", rows: 10, seatsPerRow: 12, vipRows: [5, 6] },
  { name: "Phòng 2", rows: 8, seatsPerRow: 12, vipRows: [4, 5] },
];

const combos = [
  { name: "Combo Bắp Nước", description: "Một bắp rang và một nước ngọt.", price: 85000 },
  { name: "Combo Đôi", description: "Hai bắp rang và hai nước ngọt.", price: 150000 },
];

const validateSeedUsers = () => {
  for (const user of userSeeds) {
    if (!user.email || !user.password || user.password.length < 6) {
      throw new Error(`Cần cấu hình email và mật khẩu (ít nhất 6 ký tự) cho seed ${user.role}`);
    }
  }
  if (new Set(userSeeds.map(({ email }) => email.toLowerCase())).size !== userSeeds.length) {
    throw new Error("Email seed phải khác nhau");
  }
};

const seed = async () => {
  validateSeedUsers();
  await connect();

  for (const user of userSeeds) {
    const email = user.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(user.password, 10);
    await User.findOneAndUpdate(
      { email },
      { $set: { name: user.name, email, passwordHash, role: user.role, isActive: true } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  for (const movie of movies) {
    await Movie.findOneAndUpdate(
      { title: movie.title },
      { $set: movie },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  for (const room of rooms) {
    await Room.findOneAndUpdate(
      { name: room.name },
      { $set: room },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const savedMovies = await Movie.find({ title: { $in: movies.map(({ title }) => title) } });
  const savedRooms = await Room.find({ name: { $in: rooms.map(({ name }) => name) } });
  for (const [movieIndex, movie] of savedMovies.entries()) {
    for (const [roomIndex, room] of savedRooms.entries()) {
      const startTime = new Date();
      startTime.setDate(startTime.getDate() + movieIndex + 1);
      startTime.setHours(18 + roomIndex, 0, 0, 0);
      const endTime = new Date(startTime.getTime() + movie.duration * 60_000);
      await Showtime.findOneAndUpdate(
        { movieId: movie._id, roomId: room._id, startTime },
        {
          $setOnInsert: {
            movieId: movie._id,
            roomId: room._id,
            startTime,
            endTime,
            priceNormal: 100000,
            priceVip: 150000,
            status: "scheduled",
          },
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
      );
    }
  }
  for (const combo of combos) {
    await Combo.findOneAndUpdate(
      { name: combo.name },
      { $set: combo },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  console.log("Seed thành công: tài khoản, phim, phòng, suất chiếu và combo mẫu.");
};

try {
  await seed();
} catch (error) {
  console.error("Seed thất bại:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
