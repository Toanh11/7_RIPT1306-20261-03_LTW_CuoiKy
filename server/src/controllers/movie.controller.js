import MovieService from "../services/movie.service.js";

const isAdmin = (req) => req.user?.role === "admin";

export const listMovies = async (req, res) => {
    const result = await MovieService.listMovies(req.query, { isAdmin: isAdmin(req) });
    const { movies, ...pagination } = result;
    // total/totalPages giữ ở ngoài để tương thích code FE cũ
    return res.status(200).json({
        movies,
        total: pagination.total,
        totalPages: pagination.pages,
        pagination,
    });
};

export const listGenres = async (req, res) => {
    const genres = await MovieService.listGenres();
    return res.status(200).json({ genres });
};

export const getMovie = async (req, res) => {
    const movie = await MovieService.getMovie(req.params.id, { isAdmin: isAdmin(req) });
    return res.status(200).json({ movie });
};

export const createMovie = async (req, res) => {
    const movie = await MovieService.createMovie(req.body);
    return res.status(201).json({ message: "Tạo mới thành công", movie });
};

export const updateMovie = async (req, res) => {
    const movie = await MovieService.updateMovie(req.params.id, req.body);
    return res.status(200).json({ message: "Cập nhật thành công", movie });
};

export const deleteMovie = async (req, res) => {
    const movie = await MovieService.deactivateMovie(req.params.id);
    return res.status(200).json({ message: "Đã ngừng hoạt động", movie });
};