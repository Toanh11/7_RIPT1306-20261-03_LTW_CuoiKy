import VoucherUsage from "../models/voucherUsage.model.js";

const findByBookingIds = async (bookingIds, session) => {
  return VoucherUsage.find({ bookingId: { $in: bookingIds } })
    .select("voucherId")
    .session(session);
};

const deleteByIds = async (ids, session) => {
  return VoucherUsage.deleteMany({ _id: { $in: ids } }, { session });
};

const VoucherUsageRepository = {
  findByBookingIds,
  deleteByIds,
};

export default VoucherUsageRepository;