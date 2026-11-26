import Voucher from "../models/voucher.model.js";

const editableFields = [
  "code",
  "description",
  "discountType",
  "discountValue",
  "minOrderAmount",
  "maxDiscountAmount",
  "startDate",
  "endDate",
  "usageLimit",
  "isActive",
];

const requestBody = (body) => (
  body && typeof body === "object" && !Array.isArray(body) ? body : {}
);
const pickEditableFields = (body) => Object.fromEntries(
  editableFields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]),
);

export const listCoupons = async (req, res) => {
  const vouchers = await Voucher.find().sort({ createdAt: -1 });
  return res.status(200).json({ vouchers });
};

export const createCoupon = async (req, res) => {
  const voucher = await Voucher.create(pickEditableFields(requestBody(req.body)));
  return res.status(201).json({ message: "Tạo voucher thành công", voucher });
};

export const updateCoupon = async (req, res) => {
  const updates = pickEditableFields(requestBody(req.body));
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "Cần cung cấp ít nhất một trường hợp lệ để cập nhật" });
  }
  const voucher = await Voucher.findById(req.params.id);
  if (!voucher) return res.status(404).json({ message: "Không tìm thấy voucher" });
  Object.assign(voucher, updates);
  await voucher.save();
  return res.status(200).json({ message: "Cập nhật voucher thành công", voucher });
};

export const deleteCoupon = async (req, res) => {
  const voucher = await Voucher.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true, runValidators: true },
  );
  if (!voucher) return res.status(404).json({ message: "Không tìm thấy voucher" });
  return res.status(200).json({ message: "Đã vô hiệu hóa voucher", voucher });
};

const calculateDiscount = (voucher, amount) => {
  const rawDiscount = voucher.discountType === "percent"
    ? amount * voucher.discountValue / 100
    : voucher.discountValue;
  const cappedDiscount = voucher.maxDiscountAmount == null
    ? rawDiscount
    : Math.min(rawDiscount, voucher.maxDiscountAmount);
  return Math.min(amount, Math.round(cappedDiscount));
};

export const validateCoupon = async (req, res) => {
  const body = requestBody(req.body);
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const amount = body.orderAmount ?? 0;
  if (!code || !Number.isFinite(amount) || amount < 0) {
    return res.status(400).json({ valid: false, message: "Vui lòng nhập mã voucher và số tiền hợp lệ" });
  }

  const voucher = await Voucher.findOne({ code, isActive: true });
  if (!voucher) {
    return res.status(404).json({ valid: false, message: "Voucher không tồn tại hoặc đã bị vô hiệu hóa" });
  }
  const now = Date.now();
  if (voucher.startDate.getTime() > now || voucher.endDate.getTime() <= now) {
    return res.status(400).json({ valid: false, message: "Voucher chưa có hiệu lực hoặc đã hết hạn" });
  }
  if (voucher.usedCount >= voucher.usageLimit) {
    return res.status(400).json({ valid: false, message: "Voucher đã hết lượt sử dụng" });
  }
  if (amount < voucher.minOrderAmount) {
    return res.status(400).json({ valid: false, message: "Đơn hàng chưa đạt giá trị tối thiểu của voucher" });
  }

  return res.status(200).json({
    valid: true,
    voucher: {
      code: voucher.code,
      discountType: voucher.discountType,
      discountValue: voucher.discountValue,
      discountAmount: calculateDiscount(voucher, amount),
      endDate: voucher.endDate,
    },
  });
};

// Voucher còn dùng được với user hiện tại (còn hạn, còn lượt, chưa dùng)
export const listAvailableCoupons = async (req, res) => {
  const now = new Date();
  const [vouchers, used] = await Promise.all([
    Voucher.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gt: now },
      $expr: { $lt: ["$usedCount", "$usageLimit"] },
    })
      .select("code description discountType discountValue minOrderAmount maxDiscountAmount endDate")
      .sort({ minOrderAmount: 1 })
      .lean(),
    VoucherUsage.find({ userId: req.user._id }).select("voucherId").lean(),
  ]);
  const usedIds = new Set(used.map((u) => String(u.voucherId)));
  return res.status(200).json({ vouchers: vouchers.filter((v) => !usedIds.has(String(v._id))) });
};