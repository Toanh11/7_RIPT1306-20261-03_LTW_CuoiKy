import AppError from "./AppError.js";

export const parsePagination = (query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? defaultLimit);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
        throw new AppError("page và limit phải là số nguyên dương", 400);
    }
    return { page, limit: Math.min(limit, maxLimit) };
};

export const buildPageMeta = ({ page, limit, total }) => {
    const pages = Math.ceil(total / limit);
    return { page, limit, total, pages, hasNext: page < pages, hasPrev: page > 1 };
};