import VoucherService from "../services/voucher.service.js";
import AppError from "../utils/AppError.js";

export const listCoupons = async (req, res) => {
  const vouchers = await VoucherService.listVouchers();
  return res.status(200).json({ vouchers });
};

export const createCoupon = async (req, res) => {
  const voucher = await VoucherService.createVoucher(req.body);
  return res.status(201).json({ message: "Tạo voucher thành công", voucher });
};

export const updateCoupon = async (req, res) => {
  const voucher = await VoucherService.updateVoucher(req.params.id, req.body);
  return res.status(200).json({ message: "Cập nhật voucher thành công", voucher });
};

export const deleteCoupon = async (req, res) => {
  const voucher = await VoucherService.deactivateVoucher(req.params.id);
  return res.status(200).json({ message: "Đã vô hiệu hóa voucher", voucher });
};

// Giữ nguyên dạng { valid, message } mà FE đang dùng
export const validateCoupon = async (req, res) => {
  try {
    const result = await VoucherService.validateVoucher({
      code: req.body?.code,
      orderAmount: req.body?.orderAmount,
      userId: req.user._id,
    });
    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.status).json({ valid: false, message: error.message });
    }
    throw error;
  }
};

export const listAvailableCoupons = async (req, res) => {
  const vouchers = await VoucherService.listAvailableVouchers(req.user._id);
  return res.status(200).json({ vouchers });
};