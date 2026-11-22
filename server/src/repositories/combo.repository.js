import Combo from "../models/combo.model.js"; // model hiện có của bạn

const findActiveByIds = async (ids, session) => {
    return Combo.find({ _id: { $in: ids }, isActive: true }).session(session);
};

export default { findActiveByIds };