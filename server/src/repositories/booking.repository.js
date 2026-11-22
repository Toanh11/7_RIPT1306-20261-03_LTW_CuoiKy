import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Combo from "../models/combo.model.js";
import Room from "../models/room.model.js";
import Showtime from "../models/showtime.model.js";
import ShowtimeSeat from "../models/showtimeSeat.model.js";
import Ticket from "../models/ticket.model.js";
import Voucher from "../models/voucher.model.js";
import VoucherUsage from "../models/voucherUsage.model.js";

const listTicketsForUser = async (userId, page, limit) => {
  const filter = { userId };
  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .populate("bookingId", "bookingCode status totalPrice voucherCode discountAmount combos")
      .populate({
        path: "showtimeId",
        select: "startTime endTime movieId roomId",
        populate: [
          { path: "movieId", select: "title posterUrl duration" },
          { path: "roomId", select: "name" },
        ],
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Ticket.countDocuments(filter),
  ]);
  return { tickets, total };
};

const findSellableShowtime = (showtimeId) => Showtime.findOne({
  _id: showtimeId,
  status: "scheduled",
  startTime: { $gt: new Date() },
}).populate("roomId", "name rows seatsPerRow vipRows isActive");

const findActiveCombos = (ids, session) => {
  let query = Combo.find({ _id: { $in: ids }, isActive: true });
  if (session) query = query.session(session);
  return query;
};

const findActiveVoucher = (code) => Voucher.findOne({ code, isActive: true });

const hasUsedVoucher = (voucherId, userId) => VoucherUsage.exists({ voucherId, userId });

const withTransaction = async (operation) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } finally {
    await session.endSession();
  }
};

const findCurrentShowtime = (showtimeId, session) => Showtime.findOne({
  _id: showtimeId,
  status: "scheduled",
  startTime: { $gt: new Date() },
}).session(session);

const findRoomById = (roomId, session) => Room.findById(roomId).session(session);

const findCurrentVoucher = (voucherId, usageLimit, session) => Voucher.findOne({
  _id: voucherId,
  isActive: true,
  startDate: { $lte: new Date() },
  endDate: { $gt: new Date() },
  usedCount: { $lt: usageLimit },
}).session(session);

const createBooking = async (data, session) => {
  const [booking] = await Booking.create([data], { session });
  return booking;
};

const findShowtimeSeat = (showtimeId, seatLabel, session) => ShowtimeSeat.findOne({
  showtimeId,
  seatLabel,
}).session(session);

const updateShowtimeSeat = (filter, update, session) => ShowtimeSeat.findOneAndUpdate(
  filter,
  update,
  { new: true, session },
);

const createShowtimeSeat = async (data, session) => {
  const [seat] = await ShowtimeSeat.create([data], { session });
  return seat;
};

const createTickets = (data, session) => Ticket.insertMany(data, { session });

const incrementVoucherUsage = (voucherId, usageLimit, session) => Voucher.findOneAndUpdate(
  {
    _id: voucherId,
    isActive: true,
    startDate: { $lte: new Date() },
    endDate: { $gt: new Date() },
    usedCount: { $lt: usageLimit },
  },
  { $inc: { usedCount: 1 } },
  { new: true, session },
);

const createVoucherUsage = async (data, session) => {
  const [usage] = await VoucherUsage.create([data], { session });
  return usage;
};

const findConfirmedBooking = (bookingId, userId, session) => Booking.findOne({
  _id: bookingId,
  userId,
  status: "confirmed",
}).session(session);

const findTicketForUser = (ticketId, userId, session) => Ticket.findOne({
  _id: ticketId,
  userId,
}).select("bookingId").session(session);

const findShowtimeStartTime = (showtimeId, session) => Showtime.findById(showtimeId)
  .select("startTime")
  .session(session);

const cancelBooking = (bookingId, userId, session) => Booking.findOneAndUpdate(
  { _id: bookingId, userId, status: "confirmed" },
  { $set: { status: "cancelled", cancelledAt: new Date() } },
  { new: true, session },
);

const cancelTickets = (bookingId, session) => Ticket.updateMany(
  { bookingId, status: "valid" },
  { $set: { status: "cancelled" } },
  { session },
);

const cancelSeats = (bookingId, session) => ShowtimeSeat.updateMany(
  { bookingId, status: "confirmed" },
  { $set: { status: "cancelled" } },
  { session },
);

const deleteVoucherUsage = (bookingId, session) => VoucherUsage.deleteOne(
  { bookingId },
  { session },
);

const decrementVoucherUsage = (voucherId, session) => Voucher.updateOne(
  { _id: voucherId, usedCount: { $gt: 0 } },
  { $inc: { usedCount: -1 } },
  { session },
);

export {
  listTicketsForUser,
  findSellableShowtime,
  findActiveCombos,
  findActiveVoucher,
  hasUsedVoucher,
  withTransaction,
  findCurrentShowtime,
  findRoomById,
  findCurrentVoucher,
  createBooking,
  findShowtimeSeat,
  updateShowtimeSeat,
  createShowtimeSeat,
  createTickets,
  incrementVoucherUsage,
  createVoucherUsage,
  findConfirmedBooking,
  findTicketForUser,
  findShowtimeStartTime,
  cancelBooking,
  cancelTickets,
  cancelSeats,
  deleteVoucherUsage,
  decrementVoucherUsage,
};
