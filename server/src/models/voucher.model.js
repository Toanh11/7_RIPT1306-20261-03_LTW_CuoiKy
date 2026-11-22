import mongoose from "mongoose";

const voucherSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 40 },
  description: { type: String, trim: true, default: "" },
  discountType: { type: String, required: true, enum: ["percent", "fixed"] },
  discountValue: { type: Number, required: true, min: 0 },
  minOrderAmount: { type: Number, min: 0, default: 0 },

  // Chỉ dùng cho voucher "percent": số tiền giảm tối đa (VD giảm 20% nhưng tối đa 50.000)
  maxDiscountAmount: {
    type: Number,
    min: [1, "Số tiền giảm tối đa phải lớn hơn 0"],
    default: null,
    required: [
      function () { return this.discountType === "percent"; },
      "Voucher giảm theo % phải có số tiền giảm tối đa",
    ],
  },

  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  usageLimit: { type: Number, required: true, min: 1, validate: Number.isInteger },
  usedCount: { type: Number, min: 0, default: 0, validate: Number.isInteger },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, collection: "vouchers" });

// Voucher fixed không dùng mức tối đa, đưa về null cho dữ liệu sạch
voucherSchema.pre("validate", function (next) {
  if (this.discountType === "fixed") this.maxDiscountAmount = null;
  next();
});

voucherSchema.path("discountValue").validate(function (value) {
  return this.discountType === "percent" ? value > 0 && value <= 100 : value > 0;
}, "Giá trị giảm giá không hợp lệ");
voucherSchema.path("endDate").validate(function (value) {
  return value > this.startDate;
}, "Ngày kết thúc phải sau ngày bắt đầu");
voucherSchema.path("usedCount").validate(function (value) {
  return value <= this.usageLimit;
}, "Số lượt đã dùng không được vượt quá giới hạn");

export default mongoose.models.Voucher || mongoose.model("Voucher", voucherSchema);