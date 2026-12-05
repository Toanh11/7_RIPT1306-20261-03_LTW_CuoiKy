import AppError from "../utils/AppError.js";

const API = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

const getKey = () => {
    const key = process.env.TMDB_API_KEY?.trim();
    if (!key) throw new AppError("Thiếu TMDB_API_KEY trong biến môi trường", 500);
    return key;
};

// Hỗ trợ cả API key (v3, 32 ký tự) lẫn Read Access Token (v4, dạng JWT dài)
const request = async (path, params = {}) => {
    const key = getKey();
    const isBearer = key.length > 60;
    const url = new URL(`${API}${path}`);
    for (const [name, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) url.searchParams.set(name, value);
    }
    if (!isBearer) url.searchParams.set("api_key", key);

    const response = await fetch(url, {
        headers: isBearer ? { Authorization: `Bearer ${key}` } : undefined,
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new AppError(`TMDB trả về ${response.status} (${path})`, 502);
    return response.json();
};

const pickTrailer = (videos = []) => {
    const youtube = videos.filter((video) => video.site === "YouTube");
    const trailers = youtube.filter((video) => video.type === "Trailer");
    return (trailers.find((video) => video.official) ?? trailers[0] ?? youtube[0])?.key ?? "";
};

// Chuyển dữ liệu TMDB sang đúng schema Movie của dự án
export const mapTmdbMovie = (detail, { status, fallbackOverview = "" }) => ({
    tmdbId: detail.id,
    title: (detail.title || detail.original_title || "").trim(),
    genre: detail.genres?.length ? detail.genres.map((genre) => genre.name) : ["Khác"],
    description: detail.overview?.trim() || fallbackOverview,
    duration: detail.runtime > 0 ? detail.runtime : 100,
    releaseDate: detail.release_date ? new Date(detail.release_date) : undefined,
    posterUrl: detail.poster_path ? `${IMAGE_BASE}${detail.poster_path}` : "",
    youtubeId: pickTrailer(detail.videos?.results),
    status,
    isActive: true,
});

// list: "now_playing" (đang chiếu) hoặc "upcoming" (sắp chiếu)
export const fetchMovieIds = async ({ list, page, region }) => {
    const data = await request(`/movie/${list}`, { language: "vi-VN", page, region });
    return {
        ids: (data.results ?? []).map((movie) => movie.id),
        totalPages: data.total_pages ?? 1,
    };
};

export const fetchMovieDetail = async (tmdbId, status) => {
    const detail = await request(`/movie/${tmdbId}`, {
        language: "vi-VN",
        append_to_response: "videos",
        include_video_language: "vi,en,null",
    });

    // Phim chưa có mô tả tiếng Việt thì lấy bản tiếng Anh
    let fallbackOverview = "";
    if (!detail.overview?.trim()) {
        const english = await request(`/movie/${tmdbId}`, { language: "en-US" });
        fallbackOverview = english.overview?.trim() ?? "";
    }
    return mapTmdbMovie(detail, { status, fallbackOverview });
};