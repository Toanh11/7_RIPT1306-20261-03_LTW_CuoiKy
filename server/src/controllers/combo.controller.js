import ComboService from "../services/combo.service.js";

export const listCombos = async (req, res) => {
  const includeInactive = req.user?.role === "admin" && req.query.includeInactive === "true";
  const combos = await ComboService.listCombos({ includeInactive });
  return res.status(200).json({ combos });
};

export const createCombo = async (req, res) => {
  const combo = await ComboService.createCombo(req.body);
  return res.status(201).json({ message: "Tạo combo thành công", combo });
};

export const updateCombo = async (req, res) => {
  const combo = await ComboService.updateCombo(req.params.id, req.body);
  return res.status(200).json({ message: "Cập nhật combo thành công", combo });
};

export const deleteCombo = async (req, res) => {
  const combo = await ComboService.hideCombo(req.params.id);
  return res.status(200).json({ message: "Đã ẩn combo", combo });
};