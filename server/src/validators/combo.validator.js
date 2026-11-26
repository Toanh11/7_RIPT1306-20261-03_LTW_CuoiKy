import { Joi } from "../middlewares/validate.js";

// POST /api/combos (admin)
export const createComboSchema = Joi.object({
  name: Joi.string().trim().max(100).required().label("Tên combo"),
  description: Joi.string().trim().max(500).allow("").label("Mô tả"),
  price: Joi.number().min(0).required().label("Giá"),
  imageUrl: Joi.string().trim().uri({ allowRelative: true }).allow("").label("Ảnh"),
  isActive: Joi.boolean().label("Trạng thái"),
});

// PUT /api/combos/:id (admin): gửi trường nào sửa trường đó, ít nhất 1 trường
export const updateComboSchema = Joi.object({
  name: Joi.string().trim().max(100).label("Tên combo"),
  description: Joi.string().trim().max(500).allow("").label("Mô tả"),
  price: Joi.number().min(0).label("Giá"),
  imageUrl: Joi.string().trim().uri({ allowRelative: true }).allow("").label("Ảnh"),
  isActive: Joi.boolean().label("Trạng thái"),
}).min(1);