import VoucherUsage from "../models/voucherUsage.model.js";

const findByBookingIds = (bookingIds, session) =>
    VoucherUsage.find({ bookingId: { $in: bookingIds } })
        .select("voucherId")
        .session(session);

const deleteByIds = (ids, session) =>
    VoucherUsage.deleteMany({ _id: { $in: ids } }, { session });

const exists = ({ voucherId, userId, session }) =>
    VoucherUsage.exists({ voucherId, userId }).session(session);

const create = async ({ voucherId, userId, bookingId, session }) => {
    const [usage] = await VoucherUsage.create([{ voucherId, userId, bookingId }], { session });
    return usage;
};

// Danh sách id voucher mà user đã dùng
const findVoucherIdsByUser = (userId) => VoucherUsage.distinct("voucherId", { userId });

const VoucherUsageRepository = {
    findByBookingIds,
    deleteByIds,
    exists,
    create,
    findVoucherIdsByUser,
};

export default VoucherUsageRepository;