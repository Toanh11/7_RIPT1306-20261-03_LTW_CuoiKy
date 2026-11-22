import { Link } from "react-router-dom";
import { VideoIcon } from "lucide-react";

const MovieCard = ({ movie }) => {
  const { _id, title, genre = [], duration, posterUrl, status } = movie;
  const info = [genre.join(", "), duration ? `${duration} phút` : ""].filter(Boolean).join(" · ");

  return (
    <Link
      to={`/movies/${_id}`}
      className="group block overflow-hidden rounded-lg bg-white shadow-sm transition hover:shadow-lg dark:bg-gray-800"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-gray-200 dark:bg-gray-700">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={`Poster phim ${title}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            role="img"
            aria-label={`Chưa có poster phim ${title}`}
            className="flex h-full items-center justify-center text-5xl"
          >
            <VideoIcon className="h-12 w-12 text-gray-400" aria-hidden="true" />
          </div>
        )}
        {status === "comingSoon" && (
          <span className="absolute left-2 top-2 rounded bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
            Sắp chiếu
          </span>
        )}
      </div>

      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        {info && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{info}</p>}
        <span className="mt-2 inline-block text-xs font-medium text-red-500">Xem chi tiết →</span>
      </div>
    </Link>
  );
};

export default MovieCard;