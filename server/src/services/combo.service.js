import mongoose from "mongoose";
import ComboRepository from "../repositories/combo.repository.js";
import AppError from "../utils/AppError.js";
import { pickFields } from "../utils/pickFields.js";

const EDITABLE_FIELDS = ["name", "description", "price", "imageUrl", "isActive"];

const assertValidId = (id) => {
    if (!mongoose.isObjectIdOrHexString(id)) throw new AppError("Mã combo không hợp lệ", 400);
};

// Admin thấy cả combo đã ẩn, khách chỉ thấy combo đang bán
const listCombos = ({ isAdmin = false } = {}) =>
    ComboRepository.findAll({ includeInactive: isAdmin });

const createCombo = (payload) =>
    ComboRepository.create(pickFields(payload, EDITABLE_FIELDS));

const updateCombo = async (id, payload) => {
    assertValidId(id);
    const updates = pickFields(payload, EDITABLE_FIELDS);
    if (Object.keys(updates).length === 0) {
        throw new AppError("Cần cung cấp ít nhất một trường hợp lệ để cập nhật", 400);
    }
    const combo = await ComboRepository.updateById(id, updates);
    if (!combo) throw new AppError("Không tìm thấy combo", 404);
    return combo;
};

const hideCombo = async (id) => {
    assertValidId(id);
    const combo = await ComboRepository.deactivateById(id);
    if (!combo) throw new AppError("Không tìm thấy combo", 404);
    return combo;
};

export default { listCombos, createCombo, updateCombo, hideCombo };