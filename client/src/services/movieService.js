import api, { cleanParams } from "./api";

const MAX_LIMIT = 100; // trần limit phía BE (parsePagination)

export const movieService = {
  // GET /api/movies?page=&limit=&search=&genre=&status=&date=
  // → { movies, total, totalPages, pagination: { page, limit, total, pages, hasNext, hasPrev } }
  getMovies: async (params = {}, config = {}) => {
    const { data } = await api.get("/movies", { params: cleanParams(params), ...config });
    const pagination = data.pagination ?? {};
    const movies = data.movies ?? [];
    const total = data.total ?? pagination.total ?? movies.length;
    const totalPages = data.totalPages ?? pagination.pages ?? 1;
    return { ...data, movies, total, totalPages, pagination: { ...pagination, total, pages: totalPages } };
  },

  // Lấy TOÀN BỘ phim (duyệt hết các trang) — dùng cho dropdown, không dùng cho danh sách hiển thị
  getAllMovies: async (params = {}, config = {}) => {
    const first = await movieService.getMovies({ ...params, page: 1, limit: MAX_LIMIT }, config);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) =>
        movieService.getMovies({ ...params, page: i + 2, limit: MAX_LIMIT }, config)
      )
    );
    return { ...first, movies: [first, ...rest].flatMap((r) => r.movies) };
  },

  // danh sách thể loại có thật trong dữ liệu (cho bộ lọc)
  getGenres: async (config = {}) => {
    const { data } = await api.get("/movies/genres", config);
    return data.genres ?? [];
  },

  // lấy api id Movie
  getMovieById: async (id, config = {}) => {
    const { data } = await api.get(`/movies/${id}`, config);
    return data;
  },

  // 3 hàm sử dụng cho chức năng admin
  createMovie: async (payload) => {
    const { data } = await api.post("/movies", payload);
    return data;
  },

  updateMovie: async (id, payload) => {
    const { data } = await api.put(`/movies/${id}`, payload);
    return data;
  },

  deleteMovie: async (id) => {
    const { data } = await api.delete(`/movies/${id}`);
    return data;
  },
};