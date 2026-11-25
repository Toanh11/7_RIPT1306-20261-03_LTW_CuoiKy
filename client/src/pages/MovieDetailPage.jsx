import { useAuth } from "../context/AuthContext";
import { useMemo } from "react";
import { Link, useParams, useNavigate} from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const formatTime = (value) => new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

const formatDate = (value) => new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
}).format(new Date(value));

const EMPTY_SHOWTIMES = [];

const MovieDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const movieState = useFetch(
    (config) => movieService.getMovieById(id, config),
    [id]
  );
  const showtimeState = useFetch(
    (config) => showtimeService.getShowtimes({ movieId: id }, config),
    [id]
  );

  const movie = movieState.data?.movie;
  const showtimes = showtimeState.data?.showtimes ?? EMPTY_SHOWTIMES;
  const navigate = useNavigate();

  const showtimesByDate = useMemo(() => {
    const groups = new Map();
    showtimes.forEach((showtime) => {
      const date = new Date(showtime.startTime);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (!groups.has(key)) groups.set(key, { date, showtimes: [] });
      groups.get(key).showtimes.push(showtime);
    });
    return [...groups.values()];
  }, [showtimes]);

  if (movieState.loading) return <Spinner className="page-container" label="Đang tải phim..." />;
  if (movieState.error) {
    return (
      <section className="page-container section-block">
        <EmptyState title="Không thể tải phim" description={movieState.error.message}>
          <Link className="button button--primary" to="/">Về trang chủ</Link>
        </EmptyState>
      </section>
    );
  }
  if (!movie) return null;

  return (
    <section className="page-container section-block movie-detail">
      <Link className="back-link" to="/">← Quay lại danh sách</Link>
      <div className="movie-detail__layout">
        <aside className="movie-detail__poster">
          {movie.posterUrl
            ? <img src={movie.posterUrl} alt={`Poster phim ${movie.title}`} />
            : <div className="poster-placeholder"><span>{movie.title}</span></div>}
        </aside>

        <div className="movie-detail__content">
          <span className="status-pill status-pill--confirmed">
            {movie.status === "nowShowing" ? "Đang chiếu" : movie.status === "comingSoon" ? "Sắp chiếu" : "Đã kết thúc"}
          </span>
          <h1>{movie.title}</h1>
          <p className="movie-detail__meta">
            {(movie.genre || []).join(" · ")}
            {movie.duration ? ` · ${movie.duration} phút` : ""}
          </p>
          <p className="movie-detail__description">
            {movie.description || "Một hành trình điện ảnh đầy cảm xúc, dành cho khán giả yêu thích trải nghiệm chiếu phim trên màn ảnh lớn."}
          </p>

          {movie.youtubeId && (
            <div className="movie-trailer">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${movie.youtubeId}`}
                title={`Trailer ${movie.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          <div className="movie-showtimes">
            <h2>Suất chiếu</h2>
            {showtimeState.loading && <Spinner label="Đang tải suất chiếu..." />}
            {!showtimeState.loading && showtimesByDate.length === 0 && (
              <div className="inline-hint">Chưa có suất chiếu. Hãy quay lại sau</div>
            )}
            {showtimesByDate.map((group) => (
              <div className="showtime-group" key={group.date.toISOString()}>
                <strong>{formatDate(group.date)}</strong>
                <div className="showtime-chips">
                  {group.showtimes.map((showtime) => (
                    <button
                      className="showtime-chip"
                      type="button"
                      key={showtime._id}
                      onClick={() => navigate(`/showtimes/${showtime._id}/seats`)}
                    >
                      {formatTime(showtime.startTime)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default MovieDetailPage;
