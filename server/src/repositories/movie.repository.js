import Movie from "../models/movie.model.js";

const SORT = { createdAt: -1, _id: 1 }; // _id để thứ tự ổn định khi phân trang

const findActiveById = (movieId) => Movie.findOne({ _id: movieId, isActive: true });

const findById = (movieId) => Movie.findById(movieId);

const findPage = async (filter, { page, limit }) => {
    const [items, total] = await Promise.all([
        Movie.find(filter)
            .sort(SORT)
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Movie.countDocuments(filter),
    ]);
    return { items, total };
};

const create = (data) => Movie.create(data);

const updateById = (movieId, updates) =>
    Movie.findByIdAndUpdate(movieId, updates, { new: true, runValidators: true });

const distinctGenres = () => Movie.distinct("genre", { isActive: true });

// Khớp theo tmdbId; phim nhập từ bản cũ (chưa có tmdbId) thì khớp theo tên
const findForImport = ({ tmdbId, title }) =>
    Movie.findOne({ $or: [{ tmdbId }, { title, tmdbId: { $exists: false } }] });

const MovieRepository = {
    findActiveById,
    findById,
    findPage,
    create,
    updateById,
    distinctGenres,
    findForImport,
};

export default MovieRepository;