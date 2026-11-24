import Voucher from "../models/voucher.model.js";
import VoucherUsage from "../models/voucherUsage.model.js";

const findByCode = async (code, session) => {
    return Voucher.findOne({ code: code.toUpperCase().trim() }).session(session);
};

const findById = async (id, session) => {
    return Voucher.findById(id).session(session);
};

// Tăng usedCount nguyên tử, chỉ thành công khi còn lượt
const incrementUsage = async (voucherId, session) => {
    return Voucher.findOneAndUpdate(
        { _id: voucherId, $expr: { $lt: ["$usedCount", "$usageLimit"] } },
        { $inc: { usedCount: 1 } },
        { new: true, session }
    );
};

const hasUserUsed = async ({ voucherId, userId, session }) => {
    return VoucherUsage.exists({ voucherId, userId }).session(session);
};

const createUsage = async ({ voucherId, userId, bookingId, session }) => {
    const [usage] = await VoucherUsage.create([{ voucherId, userId, bookingId }], { session });
    return usage;
};
// Hoàn lượt dùng (khi hủy); không cho usedCount xuống dưới 0
const decrementUsage = async (voucherId, count, session) => {
    return Voucher.updateOne(
        { _id: voucherId, usedCount: { $gte: count } },
        { $inc: { usedCount: -count } },
        { session }
    );
};

const deleteUsageByBooking = (bookingId, session) => VoucherUsage.deleteOne({ bookingId }, { session });

export default {
    findByCode,
    findById,
    incrementUsage,
    hasUserUsed,
    createUsage,
    deleteUsageByBooking,
    decrementUsage,
};
