import MovieRepository from "../repositories/movie.repository.js";
import { fetchMovieDetail, fetchMovieIds } from "./tmdb.service.js";

const LISTS = [
    { list: "now_playing", status: "nowShowing" },
    { list: "upcoming", status: "comingSoon" },
];
const REQUEST_DELAY_MS = 80;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// pages: số trang mỗi danh sách (1 trang = 20 phim). update: ghi đè phim đã có. dry: chỉ xem trước.
const importFromTmdb = async ({ pages = 3, update = false, dry = false, region = "US", log = () => {} } = {}) => {
    // Gom id trước; phim nằm ở cả hai danh sách thì ưu tiên "đang chiếu"
    const targets = new Map();
    for (const { list, status } of LISTS) {
        for (let page = 1; page <= pages; page++) {
            log(`Lấy danh sách ${list} trang ${page}/${pages}...`);
            const { ids, totalPages } = await fetchMovieIds({ list, page, region });
            for (const id of ids) if (!targets.has(id)) targets.set(id, status);
            await sleep(REQUEST_DELAY_MS);
            if (page >= totalPages) break;
        }
    }
    log(`Tìm thấy ${targets.size} phim. Đang tải chi tiết...`);

    const summary = [];
    for (const [tmdbId, status] of targets) {
        try {
            const data = await fetchMovieDetail(tmdbId, status);
            if (!data.title) throw new Error("Phim không có tên");

            if (dry) {
                summary.push({ phim: data.title, trangThai: status, ketQua: "xem trước" });
            } else {
                const existing = await MovieRepository.findForImport({ tmdbId, title: data.title });
                if (!existing) {
                    await MovieRepository.create(data);
                    summary.push({ phim: data.title, trangThai: status, ketQua: "đã thêm" });
                } else if (update) {
                    existing.set(data);
                    await existing.save();
                    summary.push({ phim: data.title, trangThai: status, ketQua: "đã cập nhật" });
                } else {
                    // Gắn tmdbId cho phim nhập từ bản cũ để lần sau khớp chính xác
                    if (!existing.tmdbId) {
                        existing.tmdbId = tmdbId;
                        await existing.save();
                    }
                    summary.push({ phim: data.title, trangThai: status, ketQua: "bỏ qua (đã có)" });
                }
            }
        } catch (error) {
            summary.push({ phim: `TMDB ${tmdbId}`, trangThai: "-", ketQua: `LỖI: ${error.message}` });
        }
        await sleep(REQUEST_DELAY_MS);
    }
    return summary;
};

export default { importFromTmdb };