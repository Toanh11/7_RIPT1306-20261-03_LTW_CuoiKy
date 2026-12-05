import mongoose from "mongoose";
import MovieRepository from "../repositories/movie.repository.js";
import ShowtimeRepository from "../repositories/showtime.repository.js";
import AppError from "../utils/AppError.js";
import { buildPageMeta, parsePagination } from "../utils/pagination.js";
import { pickFields } from "../utils/pickFields.js";

const EDITABLE_FIELDS = [
    "title", "genre", "genres", "description", "duration",
    "releaseDate", "posterUrl", "youtubeId", "status", "isActive",
];
const CREATE_FIELDS = EDITABLE_FIELDS.filter((field) => field !== "isActive");
const STATUSES = ["comingSoon", "nowShowing", "ended"];

const assertValidId = (id) => {
    if (!mongoose.isValidObjectId(id)) throw new AppError("ID không hợp lệ", 400);
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseGenres = (value) => {
    if (typeof value === "string") return value.split(",").map((genre) => genre.trim()).filter(Boolean);
    if (Array.isArray(value) && value.every((genre) => typeof genre === "string")) {
        return value.flatMap((genre) => genre.split(",")).map((genre) => genre.trim()).filter(Boolean);
    }
    return null;
};

// Cho phép gửi "genres" (mảng hoặc chuỗi cách nhau dấu phẩy) thay cho "genre"
const normalizePayload = (payload) => {
    if (!Object.hasOwn(payload, "genres")) return payload;
    if (Object.hasOwn(payload, "genre")) {
        throw new AppError("Chỉ gửi một trong hai trường genre hoặc genres", 400);
    }
    const { genres, ...rest } = payload;
    const values = parseGenres(genres);
    if (!values) throw new AppError("genres phải là danh sách thể loại dạng chuỗi", 400);
    return { ...rest, genre: values };
};

// "YYYY-MM-DD" theo giờ Việt Nam -> khoảng thời gian UTC
const vietnamDayRange = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const check = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== value) return null;
    return {
        from: new Date(`${value}T00:00:00+07:00`),
        to: new Date(`${value}T23:59:59.999+07:00`),
    };
};

const buildFilter = async (query, isAdmin) => {
    const filter = {};

    if (!isAdmin) filter.isActive = true;
    else if (query.isActive === "true" || query.isActive === "false") {
        filter.isActive = query.isActive === "true";
    }

    if (typeof query.search === "string" && query.search.trim()) {
        const pattern = escapeRegex(query.search.trim().slice(0, 100));
        filter.$or = ["title", "description"].map((field) => ({
            [field]: { $regex: pattern, $options: "i" },
        }));
    }

    if (query.genre !== undefined) {
        const genres = parseGenres(query.genre);
        if (!genres?.length) throw new AppError("genre phải chứa ít nhất một thể loại hợp lệ", 400);
        filter.genre = { $in: genres };
    }

    if (query.status !== undefined && !STATUSES.includes(query.status)) {
        throw new AppError("status không hợp lệ", 400);
    }
    if (query.status) filter.status = query.status;

    if (query.date !== undefined) {
        const range = vietnamDayRange(query.date);
        if (!range) throw new AppError("date phải có định dạng YYYY-MM-DD hợp lệ", 400);
        // Chỉ tính các suất chưa chiếu
        const from = new Date(Math.max(range.from.getTime(), Date.now()));
        const movieIds = await ShowtimeRepository.findMovieIdsInRange({ from, to: range.to });
        filter._id = { $in: movieIds };
    }
    return filter;
};

const listMovies = async (query, { isAdmin = false } = {}) => {
    const paging = parsePagination(query);
    const filter = await buildFilter(query, isAdmin);
    const { items, total } = await MovieRepository.findPage(filter, paging);
    return { movies: items, ...buildPageMeta({ ...paging, total }) };
};

const getMovie = async (id, { isAdmin = false } = {}) => {
    assertValidId(id);
    const movie = await MovieRepository.findById(id);
    if (!movie || (!isAdmin && !movie.isActive)) throw new AppError("Không tìm thấy phim", 404);
    return movie;
};

const listGenres = async () => {
    const genres = await MovieRepository.distinctGenres();
    return genres.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi"));
};

const createMovie = (body) =>
    MovieRepository.create(normalizePayload(pickFields(body, CREATE_FIELDS)));

const updateMovie = async (id, body) => {
    assertValidId(id);
    const updates = normalizePayload(pickFields(body, EDITABLE_FIELDS));
    if (Object.keys(updates).length === 0) {
        throw new AppError("Cần cung cấp ít nhất một trường hợp lệ để cập nhật", 400);
    }
    const movie = await MovieRepository.updateById(id, updates);
    if (!movie) throw new AppError("Không tìm thấy phim", 404);
    return movie;
};

const deactivateMovie = async (id) => {
    assertValidId(id);
    const movie = await MovieRepository.findById(id);
    if (!movie) throw new AppError("Không tìm thấy phim", 404);
    if (await ShowtimeRepository.hasUpcomingByMovie(movie._id)) {
        throw new AppError("Không thể xóa phim đã có suất chiếu", 409);
    }
    return MovieRepository.updateById(id, { isActive: false });
};

export default { listMovies, getMovie, listGenres, createMovie, updateMovie, deactivateMovie };