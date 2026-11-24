import Ticket from "../models/ticket.model.js";

const createMany = async (docs, session) => Ticket.insertMany(docs, { session });

const listForUser = async ({ userId, page, limit }) => {
    const filter = { userId };
    const [tickets, total] = await Promise.all([
        Ticket.find(filter)
            .populate({
                path: "bookingId",
                select: "userId showtimeId combos comboAmount voucherCode discountAmount totalAmount status cancelledAt",
            })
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
            .limit(limit)
            .lean(),
        Ticket.countDocuments(filter),
    ]);
    return { tickets, total };
};

const cancelByBooking = (bookingId, userId, session) => Ticket.updateMany(
    { bookingId, userId, status: "valid" },
    { $set: { status: "cancelled", cancelledAt: new Date() } },
    { session }
);

// Hủy các vé còn hiệu lực của các đơn (vé đã dùng giữ nguyên)
const cancelValidByBookingIds = async (bookingIds, session) => {
    return Ticket.updateMany(
        { bookingId: { $in: bookingIds }, status: "valid" },
        { $set: { status: "cancelled", cancelledAt: new Date() } },
        { session }
    );
};

export default { createMany, listForUser, cancelByBooking, cancelValidByBookingIds };
