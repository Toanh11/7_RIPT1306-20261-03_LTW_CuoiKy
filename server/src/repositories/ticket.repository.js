import Ticket from "../models/ticket.model.js";

const createMany = async (docs, session) => Ticket.insertMany(docs, { session });

// Hủy các vé còn hiệu lực của các đơn (vé đã dùng giữ nguyên)
const cancelValidByBookingIds = async (bookingIds, session) => {
    return Ticket.updateMany(
        { bookingId: { $in: bookingIds }, status: "valid" },
        { $set: { status: "cancelled" } },
        { session }
    );
};

export default { createMany, cancelValidByBookingIds };