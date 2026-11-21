import mongoose from "mongoose";
import * as bookingRepository from "../repositories/booking.repository.js";
import BookingServiceError from "./booking.errors.js";

const requestBody = (body) => body && typeof body === "object" && !Array.isArray(body) ? body : {};

const hashRowLabel = (label) => {
  const match = /^([A-Z]+)(\d{1,2})$/.exec(label);
  if (!match) return null;
  let row = 0;
  for (const character of match[1]) {
    row = row * 26 + character.charCodeAt(0) - 64;
  }
  return { row, column: Number(match[2]) };
};

const pagination = (query) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
    throw new BookingServiceError(400, "page và limit phải là số nguyên dương");
  }
  return { page, limit: Math.min(limit, 100) };
};

const calculateDiscount = (voucher, amount) => {
  const discount = voucher.discountType === "percent"
    ? amount * voucher.discountValue / 100
    : voucher.discountValue;
  const capped = voucher.maxDiscountAmount == null
    ? discount
    : Math.min(discount, voucher.maxDiscountAmount);
  return Math.min(amount, Math.round(capped));
};

const isObjectId = (value) => mongoose.isValidObjectId(value);

const getMyTickets = async (userId, query) => {
  const { page, limit } = pagination(query);
  const { tickets, total } = await bookingRepository.listTicketsForUser(userId, page, limit);
  return {
    tickets,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
};

const createBooking = async (userId, body) => {
  const input = requestBody(body);
  const showtimeId = input.showtimeId;
  if (input.combos !== undefined && !Array.isArray(input.combos)) {
    throw new BookingServiceError(400, "Danh sách combo không hợp lệ");
  }
  if (input.voucherCode !== undefined && typeof input.voucherCode !== "string") {
    throw new BookingServiceError(400, "Mã voucher không hợp lệ");
  }
  const seatLabels = Array.isArray(input.seats)
    ? [...new Set(input.seats.filter((seat) => typeof seat === "string").map((seat) => seat.trim().toUpperCase()))]
    : [];
  if (!isObjectId(showtimeId) || !seatLabels.length || seatLabels.length !== input.seats.length) {
    throw new BookingServiceError(400, "Cần cung cấp suất chiếu và danh sách ghế hợp lệ");
  }

  const showtime = await bookingRepository.findSellableShowtime(showtimeId);
  if (!showtime || !showtime.roomId?.isActive) {
    throw new BookingServiceError(404, "Suất chiếu không tồn tại hoặc không còn mở bán");
  }

  const vipRows = new Set(showtime.roomId.vipRows);
  const ticketData = [];
  for (const seatLabel of seatLabels) {
    const position = hashRowLabel(seatLabel);
    if (
      !position
      || position.row > showtime.roomId.rows
      || position.column < 1
      || position.column > showtime.roomId.seatsPerRow
    ) {
      throw new BookingServiceError(400, `Ghế ${seatLabel} không thuộc sơ đồ phòng`);
    }
    const seatType = vipRows.has(position.row) ? "vip" : "normal";
    ticketData.push({
      seatLabel,
      seatType,
      price: seatType === "vip" ? showtime.priceVip : showtime.priceNormal,
    });
  }
  const seatTotal = ticketData.reduce((total, ticket) => total + ticket.price, 0);

  const requestedCombos = Array.isArray(input.combos) ? input.combos : [];
  const quantities = new Map();
  for (const item of requestedCombos) {
    if (
      !item
      || !isObjectId(item.comboId)
      || !Number.isSafeInteger(item.quantity)
      || item.quantity < 1
    ) {
      throw new BookingServiceError(400, "Danh sách combo không hợp lệ");
    }
    quantities.set(item.comboId, (quantities.get(item.comboId) || 0) + item.quantity);
  }
  const comboIds = [...quantities.keys()];
  const activeCombos = comboIds.length
    ? await bookingRepository.findActiveCombos(comboIds)
    : [];
  if (activeCombos.length !== comboIds.length) {
    throw new BookingServiceError(400, "Có combo không tồn tại hoặc đã ngừng bán");
  }
  const combos = activeCombos.map((combo) => ({
    comboId: combo._id,
    name: combo.name,
    price: combo.price,
    quantity: quantities.get(combo.id),
  }));
  const comboTotal = combos.reduce((total, combo) => total + combo.price * combo.quantity, 0);
  const subtotal = seatTotal + comboTotal;

  let voucher = null;
  let discountAmount = 0;
  const voucherCode = typeof input.voucherCode === "string"
    ? input.voucherCode.trim().toUpperCase()
    : "";
  if (voucherCode) {
    voucher = await bookingRepository.findActiveVoucher(voucherCode);
    const now = new Date();
    if (
      !voucher
      || voucher.startDate > now
      || voucher.endDate <= now
      || voucher.usedCount >= voucher.usageLimit
      || subtotal < voucher.minOrderAmount
    ) {
      throw new BookingServiceError(400, "Voucher không hợp lệ cho đơn hàng này");
    }
    if (await bookingRepository.hasUsedVoucher(voucher._id, userId)) {
      throw new BookingServiceError(409, "Bạn đã sử dụng voucher này");
    }
    discountAmount = calculateDiscount(voucher, subtotal);
  }
  const totalPrice = subtotal - discountAmount;

  try {
    return await bookingRepository.withTransaction(async (session) => {
      const currentShowtime = await bookingRepository.findCurrentShowtime(showtimeId, session);
      if (!currentShowtime) throw new BookingServiceError(409, "Suất chiếu vừa đóng hoặc đã bắt đầu");
      if (
        currentShowtime.priceNormal !== showtime.priceNormal
        || currentShowtime.priceVip !== showtime.priceVip
      ) {
        throw new BookingServiceError(409, "Giá vé vừa thay đổi, vui lòng tải lại sơ đồ ghế");
      }
      const currentRoom = await bookingRepository.findRoomById(showtime.roomId._id, session);
      if (
        !currentRoom
        || !currentRoom.isActive
        || currentRoom.rows !== showtime.roomId.rows
        || currentRoom.seatsPerRow !== showtime.roomId.seatsPerRow
        || currentRoom.vipRows.join(",") !== showtime.roomId.vipRows.join(",")
      ) {
        throw new BookingServiceError(409, "Sơ đồ phòng vừa thay đổi, vui lòng tải lại sơ đồ ghế");
      }

      if (comboIds.length) {
        const latestCombos = await bookingRepository.findActiveCombos(comboIds, session);
        const combosChanged = latestCombos.length !== combos.length
          || combos.some((snapshot) => {
            const latest = latestCombos.find(({ id }) => id === snapshot.comboId.toString());
            return !latest || latest.name !== snapshot.name || latest.price !== snapshot.price;
          });
        if (combosChanged) throw new BookingServiceError(409, "Giá combo vừa thay đổi, vui lòng thử lại");
      }

      if (voucher) {
        const latestVoucher = await bookingRepository.findCurrentVoucher(voucher._id, voucher.usageLimit, session);
        if (
          !latestVoucher
          || latestVoucher.code !== voucher.code
          || latestVoucher.discountType !== voucher.discountType
          || latestVoucher.discountValue !== voucher.discountValue
          || latestVoucher.minOrderAmount !== voucher.minOrderAmount
          || latestVoucher.maxDiscountAmount !== voucher.maxDiscountAmount
          || latestVoucher.usageLimit !== voucher.usageLimit
          || latestVoucher.usedCount >= latestVoucher.usageLimit
          || subtotal < latestVoucher.minOrderAmount
        ) {
          throw new BookingServiceError(409, "Voucher vừa thay đổi hoặc hết hiệu lực, vui lòng thử lại");
        }
      }

      const booking = await bookingRepository.createBooking({
        userId,
        showtimeId,
        voucherId: voucher?._id || null,
        voucherCode: voucher?.code || null,
        seatCount: ticketData.length,
        combos,
        comboTotal,
        subtotal,
        discountAmount,
        totalPrice,
      }, session);

      for (const ticket of ticketData) {
        const existingSeat = await bookingRepository.findShowtimeSeat(
          showtimeId,
          ticket.seatLabel,
          session,
        );
        if (!existingSeat) {
          await bookingRepository.createShowtimeSeat({
            showtimeId,
            seatLabel: ticket.seatLabel,
            status: "confirmed",
            userId,
            bookingId: booking._id,
          }, session);
          continue;
        }

        const expiredHold = existingSeat.status === "held"
          && (!existingSeat.holdExpiresAt || existingSeat.holdExpiresAt <= new Date());
        if (existingSeat.status !== "cancelled" && !expiredHold) {
          throw new BookingServiceError(409, `Ghế ${ticket.seatLabel} vừa được người khác đặt`);
        }
        const releaseFilter = existingSeat.status === "cancelled"
          ? { _id: existingSeat._id, status: "cancelled" }
          : {
            _id: existingSeat._id,
            status: "held",
            $or: [{ holdExpiresAt: null }, { holdExpiresAt: { $lte: new Date() } }],
          };
        const updatedSeat = await bookingRepository.updateShowtimeSeat(
          releaseFilter,
          {
            $set: {
              status: "confirmed",
              userId,
              bookingId: booking._id,
              holdExpiresAt: null,
            },
          },
          session,
        );
        if (!updatedSeat) throw new BookingServiceError(409, `Ghế ${ticket.seatLabel} vừa được người khác đặt`);
      }

      const tickets = await bookingRepository.createTickets(ticketData.map((ticket) => ({
        bookingId: booking._id,
        userId,
        showtimeId,
        ...ticket,
      })), session);

      if (voucher) {
        const updatedVoucher = await bookingRepository.incrementVoucherUsage(
          voucher._id,
          voucher.usageLimit,
          session,
        );
        if (!updatedVoucher) throw new BookingServiceError(409, "Voucher vừa hết lượt sử dụng");
        await bookingRepository.createVoucherUsage({
          voucherId: voucher._id,
          userId,
          bookingId: booking._id,
        }, session);
      }
      return { booking, tickets };
    });
  } catch (error) {
    if (error instanceof BookingServiceError) throw error;
    if (error.code === 11000) {
      throw new BookingServiceError(409, "Ghế hoặc voucher vừa được sử dụng trong đơn khác");
    }
    throw error;
  }
};

const cancelMyTicket = async (userId, ticketOrBookingId) => {
  if (!isObjectId(ticketOrBookingId)) {
    throw new BookingServiceError(400, "Mã vé hoặc đơn đặt không hợp lệ");
  }

  const cutoffHours = Number(process.env.BOOKING_CANCELLATION_CUTOFF_HOURS || 2);
  if (!Number.isFinite(cutoffHours) || cutoffHours < 0) {
    throw new Error("BOOKING_CANCELLATION_CUTOFF_HOURS phải là số không âm");
  }

  return bookingRepository.withTransaction(async (session) => {
    let booking = await bookingRepository.findConfirmedBooking(
      ticketOrBookingId,
      userId,
      session,
    );
    if (!booking) {
      const ticket = await bookingRepository.findTicketForUser(ticketOrBookingId, userId, session);
      if (ticket) {
        booking = await bookingRepository.findConfirmedBooking(ticket.bookingId, userId, session);
      }
    }
    if (!booking) throw new BookingServiceError(404, "Không tìm thấy đơn đặt vé đang xác nhận");

    const showtime = await bookingRepository.findShowtimeStartTime(booking.showtimeId, session);
    if (!showtime) throw new BookingServiceError(404, "Không tìm thấy suất chiếu");
    const cutoff = cutoffHours * 60 * 60 * 1000;
    if (Date.now() >= showtime.startTime.getTime() - cutoff) {
      throw new BookingServiceError(400, `Không thể hủy vé trong vòng ${cutoffHours} giờ trước giờ chiếu`);
    }

    const cancelledBooking = await bookingRepository.cancelBooking(booking._id, userId, session);
    if (!cancelledBooking) throw new BookingServiceError(409, "Đơn đặt vé đã được cập nhật");
    await bookingRepository.cancelTickets(booking._id, session);
    await bookingRepository.cancelSeats(booking._id, session);
    if (booking.voucherId) {
      const usage = await bookingRepository.deleteVoucherUsage(booking._id, session);
      if (usage.deletedCount) {
        await bookingRepository.decrementVoucherUsage(booking.voucherId, session);
      }
    }
    return cancelledBooking;
  });
};

export { getMyTickets, createBooking, cancelMyTicket };
