import Combo from "../models/combo.model.js";

const bodyObject = (body) => (
  body && typeof body === "object" && !Array.isArray(body) ? body : {}
);
const editableFields = ["name", "description", "price", "imageUrl", "isActive"];
const pickFields = (body) => Object.fromEntries(
  editableFields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]),
);

export const listCombos = async (req, res) => {
  const filter = req.user?.role === "admin" ? {} : { isActive: true };
  const combos = await Combo.find(filter).sort({ name: 1 });
  return res.status(200).json({ combos });
};

export const createCombo = async (req, res) => {
  const combo = await Combo.create(pickFields(bodyObject(req.body)));
  return res.status(201).json({ message: "Tạo combo thành công", combo });
};

export const updateCombo = async (req, res) => {
  const updates = pickFields(bodyObject(req.body));
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "Cần cung cấp ít nhất một trường hợp lệ để cập nhật" });
  }
  const combo = await Combo.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!combo) return res.status(404).json({ message: "Không tìm thấy combo" });
  return res.status(200).json({ message: "Cập nhật combo thành công", combo });
};

export const deleteCombo = async (req, res) => {
  const combo = await Combo.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true, runValidators: true },
  );
  if (!combo) return res.status(404).json({ message: "Không tìm thấy combo" });
  return res.status(200).json({ message: "Đã ẩn combo", combo });
};
