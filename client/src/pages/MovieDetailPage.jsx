import { Link, useParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import Poster from "../components/Poster";
import ShowtimeList from "../components/ShowtimeList";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const STATUS_LABEL = { nowShowing: "Đang chiếu", comingSoon: "Sắp chiếu", ended: "Đã kết thúc" };

// youtubeId có thể là mã 11 ký tự hoặc cả đường dẫn YouTube; lấy ra mã.
const toYoutubeId = (value = "") => value.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)?.[1] ?? value.trim();

const MovieDetailPage = () => {
  const { id } = useParams();
  const movieQuery = useFetch((config) => movieService.getMovieById(id, config), [id]);
  const showtimeQuery = useFetch((config) => showtimeService.getShowtimes({ movieId: id }, config), [id]);

  if (movieQuery.loading) return <Spinner />;

  const movie = movieQuery.data?.movie;
  const notFound = !movie || [400, 404].includes(movieQuery.error?.status);

  if (movieQuery.error && !notFound) {
    return (
      <div role="alert" className="center">
        <p className="alert" style={{ display: "inline-block" }}>{movieQuery.error.message}</p>
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={movieQuery.refetch} className="btn">
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="page">
        <EmptyState title="Không tìm thấy phim" message="Phim không tồn tại hoặc đã ngừng hoạt động." icon="🔍">
          <Link to="/" className="btn">
            Về trang chủ
          </Link>
        </EmptyState>
      </div>
    );
  }

  const { title, genre = [], duration, description, youtubeId, status, releaseDate } = movie;
  const showtimes = showtimeQuery.data?.showtimes ?? [];

  let showtimeContent;
  if (showtimeQuery.loading) {
    showtimeContent = <Spinner size="sm" label="Đang tải suất chiếu..." />;
  } else if (showtimeQuery.error) {
    showtimeContent = (
      <div role="alert" className="center">
        <p className="alert" style={{ display: "inline-block" }}>{showtimeQuery.error.message}</p>
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={showtimeQuery.refetch} className="btn">
            Thử lại
          </button>
        </div>
      </div>
    );
  } else if (showtimes.length === 0) {
    showtimeContent = (
      <div className="box">
        <p className="muted" style={{ margin: 0 }}>Chưa có suất chiếu. Hãy quay lại sau nhé!</p>
      </div>
    );
  } else {
    showtimeContent = <ShowtimeList showtimes={showtimes} />;
  }

  return (
    <article className="page">
      <Link to="/" className="back">
        ← Về trang chủ
      </Link>
      <div className="two">
        <div>
          <Poster movie={movie} showTag={false} />
        </div>
        <div>
          <span className={`st ${status === "ended" ? "x" : ""}`}>{STATUS_LABEL[status] ?? "Phim"}</span>
          <h1 style={{ marginTop: 10 }}>{title}</h1>
          <p className="muted">
            {[genre.join(", "), duration ? `${duration} phút` : "", releaseDate ? `Khởi chiếu ${new Date(releaseDate).toLocaleDateString("vi-VN")}` : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {description && <p style={{ whiteSpace: "pre-line" }}>{description}</p>}

          <div className="trailer">
            {youtubeId ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(toYoutubeId(youtubeId))}`}
                title={`Trailer phim ${title}`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <p className="muted">Phim chưa có trailer.</p>
            )}
          </div>

          <h2>Suất chiếu</h2>
          {showtimeContent}
        </div>
      </div>
    </article>
  );
};

export default MovieDetailPage;