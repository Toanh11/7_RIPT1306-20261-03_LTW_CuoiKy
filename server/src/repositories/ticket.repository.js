import Ticket from "../models/ticket.model.js";

const createMany = async (docs, session) => Ticket.insertMany(docs, { session });

const listForUser = async ({ userId, page, limit }) => {
    const filter = { userId };
    const [tickets, total] = await Promise.all([
        Ticket.find(filter)
            .populate({
                path: "bookingId",
                select: "user_id showtime_id combos combo_amount voucher_code discount_amount total_amount status cancelled_at",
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
    { $set: { status: "cancelled" } },
    { session }
);

export default { createMany, listForUser, cancelByBooking };