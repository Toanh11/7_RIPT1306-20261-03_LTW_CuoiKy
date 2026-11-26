import Combo from "../models/combo.model.js";

const findAll = ({ includeInactive = false } = {}) =>
    Combo.find(includeInactive ? {} : { isActive: true }).sort({ name: 1 }).lean();

const findActiveByIds = (ids, session) =>
    Combo.find({ _id: { $in: ids }, isActive: true }).session(session).lean();

const create = (data) => Combo.create(data);

const updateById = (id, updates) =>
    Combo.findByIdAndUpdate(id, updates, { new: true, runValidators: true });

const deactivateById = (id) =>
    Combo.findByIdAndUpdate(id, { isActive: false }, { new: true });

export default { findAll, findActiveByIds, create, updateById, deactivateById };