import { Link } from "react-router-dom";

const MovieCard = ({ movie }) => {
  const { _id, title, genre = [], duration, posterUrl, status } = movie;
  const info = [genre.join(", "), duration ? `${duration} phút` : ""].filter(Boolean).join(" · ");
  const initials = title
    ?.split(" ")
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <Link to={`/movies/${_id}`} className="movie-card">
      <div className="movie-card__poster">
        {status !== "comingSoon" && <span className="movie-card__hot">HOT</span>}
        {posterUrl ? (
          <img src={posterUrl} alt={`Poster phim ${title}`} loading="lazy" />
        ) : (
          <div className="poster-placeholder" role="img" aria-label={`Chưa có poster phim ${title}`}>
            <span className="poster-placeholder__initials">{initials || "RC"}</span>
          </div>
        )}
        <span className="movie-card__poster-title">{title}</span>
        {duration && <span className="movie-card__poster-meta">{genre.join(" · ")} · {duration}’</span>}
        {status === "comingSoon" && (
          <span className="movie-card__status">Sắp chiếu</span>
        )}
      </div>

      <div className="movie-card__content">
        <h3 className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
        {info && <p>{info}</p>}
        <div className="movie-card__meta">
          <span>{duration ? `${duration} phút` : "REDCINE"}</span>
          <span className="movie-card__action">Xem chi tiết →</span>
        </div>
      </div>
    </Link>
  );
};

export default MovieCard;