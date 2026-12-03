import mongoose from "mongoose";
import Movie from "../models/movie.model.js";
import { calcEndTime } from "../models/showtime.model.js";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import RoomRepository from "../repositories/room.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import BookingRepository from "../repositories/booking.repository.js";
import TicketRepository from "../repositories/ticket.repository.js";
import ShowtimeSeatService from "./showtimeSeat.service.js";
import VoucherService from "./voucher.service.js";
import AppError from "../utils/AppError.js";
import { emitShowtimeCancelled } from "../config/socket.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const assertValidId = (id) => {
    if (!mongoose.isObjectIdOrHexString(id)) throw new AppError("Suất chiếu không hợp lệ", 400);
};

const listShowtimes = async (req, res, next) => {
  try {
    const query = req.validated?.query ?? req.query;
    const { movieId, roomId, date } = query;
    // Chỉ admin mới được xem suất đã qua
    const includePast =
      req.user?.role === "admin" &&
      (query.includePast === true || query.includePast === "true");

    const showtimes = await ShowtimeService.listShowtimes({ movieId, roomId, date, includePast });
    return res.status(200).json({ showtimes });
  } catch (error) {
    next(error);
  }
};
const getShowtime = async (showtimeId) => {
    assertValidId(showtimeId);
    const showtime = await ShowtimeRepository.findByIdWithDetails(showtimeId);
    if (!showtime) throw new AppError("Không tìm thấy suất chiếu", 404);
    return showtime;
};

const throwIfScheduleConflict = (conflict) => {
    if (!conflict) return;
    const error = new AppError("Phòng chiếu đã có suất chiếu trùng thời gian", 409);
    error.conflict = {
        movie: conflict.movieId?.title ?? "không rõ",
        startTime: conflict.startTime,
        endTime: conflict.endTime,
    };
    throw error;
};

const createShowtime = async (payload) => {
    const session = await mongoose.startSession();
    let showtimeId;

    try {
        await session.withTransaction(async () => {
            const movie = await Movie.findOne({ _id: payload.movieId, isActive: true })
                .select("duration")
                .session(session);
            if (!movie) throw new AppError("Phim không tồn tại hoặc đã ngừng hoạt động", 404);

            const room = await RoomRepository.findActiveById(payload.roomId, session);
            if (!room) throw new AppError("Phòng chiếu không tồn tại hoặc đã ngừng hoạt động", 404);

            const startTime = new Date(payload.startTime);
            if (Number.isNaN(startTime.getTime()) || startTime <= new Date()) {
                throw new AppError("Giờ bắt đầu phải ở trong tương lai", 400);
            }
            const endTime = calcEndTime(startTime, movie.duration);

            await RoomRepository.touch(room._id, session);
            const conflict = await ShowtimeRepository.findOverlapping({
                roomId: room._id,
                startTime,
                endTime,
                session,
            });
            throwIfScheduleConflict(conflict);

            const showtime = await ShowtimeRepository.create(
                {
                    movieId: movie._id,
                    roomId: room._id,
                    startTime,
                    endTime,
                    priceNormal: payload.priceNormal,
                    priceVip: payload.priceVip,
                    status: "scheduled",
                },
                session
            );
            await ShowtimeSeatService.createSeatsForShowtime({ showtime, room, session });
            showtimeId = showtime._id;
        });

        return getShowtime(showtimeId);
    } finally {
        await session.endSession();
    }
};

const cancelShowtime = async (showtimeId) => {
    assertValidId(showtimeId);

    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const showtime = await ShowtimeRepository.findById(showtimeId, session);
            if (!showtime) throw new AppError("Không tìm thấy suất chiếu", 404);
            if (showtime.status !== "scheduled") {
                throw new AppError("Suất chiếu đã được hủy", 409);
            }

            const bookings = await BookingRepository.findActiveByShowtime(showtimeId, session);
            const bookingIds = bookings.map((booking) => booking._id);

            if (bookingIds.length > 0) {
                await VoucherService.refundUsages(bookingIds, session);
                await TicketRepository.cancelValidByBookingIds(bookingIds, session);

                const cancelled = await BookingRepository.cancelManyByIds(bookingIds, session);
                if (cancelled.modifiedCount !== bookingIds.length) {
                    throw new AppError("Đơn đặt vé đã thay đổi, vui lòng thử lại", 409);
                }
            }

            await ShowtimeSeatRepository.cancelByShowtime(showtimeId, session);
            const cancelledShowtime = await ShowtimeRepository.cancelScheduledById(showtimeId, session);
            if (!cancelledShowtime) {
                throw new AppError("Suất chiếu đã thay đổi, vui lòng thử lại", 409);
            }
        });
        
        emitShowtimeCancelled(showtimeId); // SAU khi commit
        return getShowtime(showtimeId);
    } finally {
        await session.endSession();
    }
};

const ShowtimeService = {
    listShowtimes,
    getShowtime,
    createShowtime,
    cancelShowtime,
};

export default ShowtimeService;