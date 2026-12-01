import "dotenv/config";
import mongoose from "mongoose";
import Movie from "../models/movie.model.js";

// query: tên tìm trên TMDB (tên gốc hoặc tên tiếng Việt), year: năm phát hành (tùy chọn, giúp tìm đúng phim)
// status: nowShowing | comingSoon | ended (bỏ trống thì tự suy ra từ ngày khởi chiếu)
const MOVIES = [
  // Đang chiếu
  { query: "Dune: Part Two", year: 2024, status: "nowShowing" },
  { query: "Inside Out 2", year: 2024, status: "nowShowing" },
  { query: "Kung Fu Panda 4", year: 2024, status: "nowShowing" },
  { query: "Mai", year: 2024, status: "nowShowing" },
  { query: "Deadpool & Wolverine", year: 2024, status: "nowShowing" },
  { query: "Godzilla x Kong: The New Empire", year: 2024, status: "nowShowing" },
  { query: "Despicable Me 4", year: 2024, status: "nowShowing" },
  { query: "Moana 2", year: 2024, status: "nowShowing" },
  { query: "Oppenheimer", year: 2023, status: "nowShowing" },
  { query: "Barbie", year: 2023, status: "nowShowing" },
  { query: "Spider-Man: Across the Spider-Verse", year: 2023, status: "nowShowing" },
  { query: "Mission: Impossible - Dead Reckoning Part One", year: 2023, status: "nowShowing" },
  // Sắp chiếu
  { query: "Avatar: The Way of Water", year: 2022, status: "comingSoon" },
  { query: "Top Gun: Maverick", year: 2022, status: "comingSoon" },
  { query: "Interstellar", year: 2014, status: "comingSoon" },
  { query: "Inception", year: 2010, status: "comingSoon" },
  { query: "Avengers: Endgame", year: 2019, status: "comingSoon" },
  { query: "Joker", year: 2019, status: "comingSoon" },
  { query: "Parasite", year: 2019, status: "comingSoon" },
  { query: "The Batman", year: 2022, status: "comingSoon" },
];

const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
const API = "https://api.themoviedb.org/3";
const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry");
const UPDATE = args.has("--update");

const key = process.env.TMDB_API_KEY;
if (!key) {
  console.error("Thiếu TMDB_API_KEY trong server/.env");
  process.exit(1);
}

// Key v3 (32 ký tự) gửi qua query; token v4 (rất dài) gửi qua header Bearer
const isBearer = key.length > 60;
const tmdb = async (path, params = {}) => {
  const url = new URL(`${API}${path}`);
  Object.entries(params).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, v));
  if (!isBearer) url.searchParams.set("api_key", key);
  const res = await fetch(url, isBearer ? { headers: { Authorization: `Bearer ${key}` } } : undefined);
  if (!res.ok) throw new Error(`TMDB ${res.status} ${path}`);
  return res.json();
};

const pickTrailer = (videos = []) => {
  const youtube = videos.filter((v) => v.site === "YouTube");
  const trailers = youtube.filter((v) => v.type === "Trailer");
  return (trailers.find((v) => v.official) ?? trailers[0] ?? youtube[0])?.key ?? "";
};

const inferStatus = (releaseDate) => {
  if (!releaseDate) return "comingSoon";
  return new Date(releaseDate) > new Date() ? "comingSoon" : "nowShowing";
};

const fetchMovie = async ({ query, year, status }) => {
  const search = await tmdb("/search/movie", { query, year, language: "vi-VN", include_adult: "false" });
  const hit = search.results?.[0];
  if (!hit) throw new Error("Không tìm thấy trên TMDB");

  const detail = await tmdb(`/movie/${hit.id}`, {
    language: "vi-VN",
    append_to_response: "videos",
    include_video_language: "vi,en,null",
  });

  let description = detail.overview?.trim();
  if (!description) {
    const en = await tmdb(`/movie/${hit.id}`, { language: "en-US" });
    description = en.overview?.trim() ?? "";
  }

  const releaseDate = detail.release_date ? new Date(detail.release_date) : undefined;
  return {
    title: detail.title || detail.original_title,
    genre: detail.genres?.length ? detail.genres.map((g) => g.name) : ["Khác"],
    description,
    duration: detail.runtime > 0 ? detail.runtime : 100, // thiếu thời lượng thì tạm 100 phút, sửa lại trong trang admin
    releaseDate,
    posterUrl: detail.poster_path ? `${IMAGE_BASE}${detail.poster_path}` : "",
    youtubeId: pickTrailer(detail.videos?.results),
    status: status ?? inferStatus(detail.release_date),
    isActive: true,
  };
};

const main = async () => {
  if (!DRY) {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI || process.env.DB_URI || process.env.DATABASE_URL;
    if (!uri) throw new Error("Không thấy chuỗi kết nối MongoDB trong .env (MONGO_URI / MONGODB_URI / DB_URI)");
    await mongoose.connect(uri);
  }

  const summary = [];
  for (const item of MOVIES) {
    try {
      const data = await fetchMovie(item);
      if (DRY) {
        summary.push({ phim: data.title, trangThai: data.status, poster: data.posterUrl ? "có" : "THIẾU", trailer: data.youtubeId ? "có" : "không", ketQua: "xem trước" });
        continue;
      }
      const existing = await Movie.findOne({ title: data.title });
      let result;
      if (!existing) {
        await Movie.create(data);
        result = "đã thêm";
      } else if (UPDATE) {
        existing.set(data);
        await existing.save();
        result = "đã cập nhật";
      } else {
        result = "bỏ qua (đã có)";
      }
      summary.push({ phim: data.title, trangThai: data.status, poster: data.posterUrl ? "có" : "THIẾU", trailer: data.youtubeId ? "có" : "không", ketQua: result });
    } catch (error) {
      summary.push({ phim: item.query, trangThai: "-", poster: "-", trailer: "-", ketQua: `LỖI: ${error.message}` });
    }
  }
  console.table(summary);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());