import mongoose from "mongoose";
import Movie from "../models/movie.model.js";
import Showtime, { calcEndTime } from "../models/showtime.model.js";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import RoomRepository from "../repositories/room.repository.js";
import ShowtimeSeatRepository from "../repositories/showtimeSeat.repository.js";
import BookingRepository from "../repositories/booking.repository.js";
import TicketRepository from "../repositories/ticket.repository.js";
import VoucherRepository from "../repositories/voucher.repository.js";
import VoucherUsageRepository from "../repositories/voucherUsage.repository.js";
import AppError from "../utils/AppError.js";
import { SEAT_HOLD_DURATION_MS, HOLD_GRACE_MS } from "../config/booking.js";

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

// 1. Sơ đồ ghế
// Ghế LOCKED đã hết hạn được hiển thị là AVAILABLE ngay, không cần chờ job dọn dẹp.
// Đọc dữ liệu DB theo camelCase; key trả về cho client giữ nguyên snake_case để không vỡ API.
const getSeatMap = async ({ showtimeId, userId }) => {
    if (!mongoose.isValidObjectId(showtimeId)) {
        throw new AppError("Suất chiếu không hợp lệ", 400);
    }

    const openShowtime = await ShowtimeRepository.findOpenById(showtimeId);
    if (!openShowtime) {
        throw new AppError("Không tìm thấy suất chiếu đang mở", 404);
    }

    const now = new Date();
    const rawSeats = await ShowtimeSeatRepository.findSeatsByShowtime(showtimeId);

    if (rawSeats.length === 0) {
        throw new AppError("Suất chiếu chưa có sơ đồ ghế", 404);
    }

    const seats = rawSeats
        .map((seat) => {
            const lockExpired = seat.status === "LOCKED" && seat.lockedUntil <= now;
            const status = lockExpired ? "AVAILABLE" : seat.status;

            return {
                seat_id: seat.seatId,
                seat_number: seat.seatNumber,
                seat_type: seat.seatType,
                seat_row: seat.seatRow,
                seat_col: seat.seatCol,
                price: seat.price,
                status,
                // Không trả lockedBy của người khác, chỉ cho biết ghế có phải của mình không
                is_mine:
                    status === "LOCKED" &&
                    !!userId &&
                    String(seat.lockedBy) === String(userId),
            };
        })
        .sort((a, b) => a.seat_row - b.seat_row || a.seat_col - b.seat_col);

    const summary = seats.reduce(
        (acc, seat) => {
            acc.total += 1;
            acc[seat.status.toLowerCase()] += 1;
            return acc;
        },
        { total: 0, available: 0, locked: 0, booked: 0, cancelled: 0 }
    );

    return { showtime_id: showtimeId, summary, seats };
};

// 2. Ghế của một booking (màn hình chọn combo)
const getBookingSeats = async ({ bookingId, userId }) => {
    if (!mongoose.isValidObjectId(bookingId)) {
        throw new AppError("Booking không hợp lệ", 400);
    }

    const seats = await ShowtimeSeatRepository.findSeatsByBooking({ bookingId, userId });
    if (seats.length === 0) throw new AppError("Không tìm thấy ghế của booking", 404);

    return {
        seats,
        ticket_amount: seats.reduce((sum, s) => sum + s.price, 0),
    };
};

// 3. Tạo ghế cho suất chiếu từ Room (rows × seatsPerRow, vipRows)
const buildSeatDocs = (showtime, room) => {
    const vipRows = new Set(room.vipRows);
    const docs = [];

    for (let row = 1; row <= room.rows; row += 1) {
        const isVip = vipRows.has(row);
        for (let col = 1; col <= room.seatsPerRow; col += 1) {
            docs.push({
                showtimeId: showtime._id,
                roomId: room._id,
                seatId: new mongoose.Types.ObjectId(),
                seatNumber: `${rowLabel(row)}${col}`,
                seatType: isVip ? "vip" : "normal",
                seatRow: row,
                seatCol: col,
                price: isVip ? showtime.priceVip : showtime.priceNormal,
                status: "AVAILABLE",
                lockedBy: null,
                lockedUntil: null,
                bookingId: null,
            });
        }
    }
    return docs;
};

// Dùng session của transaction bên ngoài, không tự mở transaction mới
const createSeatsForShowtime = async ({ showtime, room, session }) => {
    const docs = buildSeatDocs(showtime, room);
    if (docs.length === 0) throw new AppError("Phòng chiếu chưa có ghế", 400);

    const result = await ShowtimeSeatRepository.upsertManyForShowtime(docs, session);
    return { created: result.upsertedCount, skipped: docs.length - result.upsertedCount };
};

// 4. Dọn ghế và booking hết hạn (cho cron job)
const releaseExpiredHolds = async () => {
    const cutoff = new Date(Date.now() - SEAT_HOLD_DURATION_MS - HOLD_GRACE_MS);
    const seatResult = await ShowtimeSeatRepository.releaseExpiredSeats();
    const bookingResult = await BookingRepository.cancelExpiredPendingBookings(cutoff);

    return {
        releasedSeats: seatResult.modifiedCount,
        cancelledBookings: bookingResult.modifiedCount,
    };
};

const listShowtimes = async ({ movieId, roomId, date, includePast = false } = {}) => {
    const filter = { status: "scheduled" };
    const now = new Date();
    // trang quản trị xem cả suất đã qua
    if (!includePast) filter.startTime = { $gte: new Date() };
    if (movieId) filter.movieId = movieId;
    if (roomId) filter.roomId = roomId;

    if (date) {
        const utcDate = new Date(`${date}T00:00:00.000Z`);
        if (Number.isNaN(utcDate.getTime()) || utcDate.toISOString().slice(0, 10) !== date) {
            throw new AppError("Ngày lọc không hợp lệ", 400);
        }
        const dayStart = new Date(`${date}T00:00:00.000+07:00`);
        filter.startTime = {
            // Nếu lọc đúng ngày hôm nay thì vẫn không lấy các suất đã qua giờ
            $gte: new Date(Math.max(dayStart.getTime(), now.getTime())),
            $lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
        };
    }

    return ShowtimeRepository.findScheduled(filter);
};

const getShowtime = async (showtimeId) => {
    if (!mongoose.isValidObjectId(showtimeId)) {
        throw new AppError("Suất chiếu không hợp lệ", 400);
    }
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

            const showtime = await ShowtimeRepository.create({
                movieId: movie._id,
                roomId: room._id,
                startTime,
                endTime,
                priceNormal: payload.priceNormal,
                priceVip: payload.priceVip,
                status: "scheduled",
            }, session);
            await createSeatsForShowtime({ showtime, room, session });
            showtimeId = showtime._id;
        });

        return getShowtime(showtimeId);
    } finally {
        await session.endSession();
    }
};

const updateShowtime = async ({ showtimeId, payload }) => {
    if (!mongoose.isValidObjectId(showtimeId)) {
        throw new AppError("Suất chiếu không hợp lệ", 400);
    }

    const updates = {};
    for (const key of ["priceNormal", "priceVip"]) {
        if (payload[key] !== undefined) {
            if (!Number.isFinite(payload[key]) || payload[key] <= 0) {
                throw new AppError("Giá vé phải lớn hơn 0", 400);
            }
            updates[key] = payload[key];
        }
    }
    if (Object.keys(updates).length === 0) {
        throw new AppError("Không có thông tin giá vé để cập nhật", 400);
    }

    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            const showtime = await ShowtimeRepository.updateScheduledById({
                showtimeId,
                updates,
                session,
            });
            if (!showtime) {
                throw new AppError("Suất chiếu không tồn tại, đã hủy hoặc đã bắt đầu", 409);
            }
            if (updates.priceNormal !== undefined) {
                await ShowtimeSeatRepository.updatePriceByType({
                    showtimeId,
                    seatType: "normal",
                    price: updates.priceNormal,
                    session,
                });
            }
            if (updates.priceVip !== undefined) {
                await ShowtimeSeatRepository.updatePriceByType({
                    showtimeId,
                    seatType: "vip",
                    price: updates.priceVip,
                    session,
                });
            }
        });

        return getShowtime(showtimeId);
    } finally {
        await session.endSession();
    }
};

const cancelShowtime = async (showtimeId) => {
    if (!mongoose.isValidObjectId(showtimeId)) {
        throw new AppError("Suất chiếu không hợp lệ", 400);
    }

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
                const usages = await VoucherUsageRepository.findByBookingIds(bookingIds, session);
                const usageIds = usages.map((usage) => usage._id);
                const usageCounts = new Map();
                for (const usage of usages) {
                    const voucherId = String(usage.voucherId);
                    usageCounts.set(voucherId, (usageCounts.get(voucherId) ?? 0) + 1);
                }

                if (usageIds.length > 0) {
                    await VoucherUsageRepository.deleteByIds(usageIds, session);
                    for (const [voucherId, count] of usageCounts) {
                        const result = await VoucherRepository.decrementUsage(voucherId, count, session);
                        if (result.modifiedCount !== 1) {
                            throw new Error("Không thể đồng bộ lượt dùng voucher khi hủy suất chiếu");
                        }
                    }
                }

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

        return getShowtime(showtimeId);
    } finally {
        await session.endSession();
    }
};

const ShowtimeSeatService = {
    listShowtimes,
    getShowtime,
    createShowtime,
    updateShowtime,
    cancelShowtime,
    getSeatMap,
    getBookingSeats,
    createSeatsForShowtime,
    releaseExpiredHolds,
};

export default ShowtimeSeatService;