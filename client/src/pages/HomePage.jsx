import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { movieService } from "../services/movieService";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import Spinner from "../components/Spinner";

const HomePage = () => {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    movieService.getMovies({ limit: 8 })
      .then((result) => {
        if (active) setMovies(result.movies || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Không tải được danh sách phim");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <>
      <section className="hero-banner">
        <div className="hero-banner__content page-container">
          <span className="eyebrow">TRẢI NGHIỆM ĐIỆN ẢNH</span>
          <h1>Mỗi bộ phim,<br /><span>một thế giới mới.</span></h1>
          <p>Chọn bộ phim yêu thích và cùng REDCINE bắt đầu câu chuyện của bạn.</p>
          <a className="button button--primary" href="#movies">Khám phá phim <span aria-hidden="true">→</span></a>
        </div>
        <div className="hero-banner__orb hero-banner__orb--one" />
        <div className="hero-banner__orb hero-banner__orb--two" />
      </section>
      <section className="page-container section-block" id="movies">
        <div className="section-heading">
          <div>
            <span className="eyebrow">LỰA CHỌN CỦA BẠN</span>
            <h2>Phim đang chiếu</h2>
          </div>
          <span className="section-heading__note">Những câu chuyện đang chờ bạn</span>
        </div>
        {loading && <Spinner label="Đang tải phim..." />}
        {error && <div className="inline-error" role="alert">{error}</div>}
        {!loading && !error && !movies.length && <EmptyState title="Chưa có phim" description="Danh sách phim sẽ sớm được cập nhật." />}
        {!loading && movies.length > 0 && (
          <div className="movie-grid">
            {movies.map((movie) => (
              <article className="movie-card" key={movie._id}>
                <div className="movie-card__poster">
                  {movie.posterUrl
                    ? <img src={movie.posterUrl} alt={`Poster phim ${movie.title}`} loading="lazy" />
                    : <div className="poster-placeholder"><span>RED<br />CINE</span><span className="poster-placeholder__play">▶</span></div>}
                  <span className="movie-card__status">{movie.status === "nowShowing" ? "Đang chiếu" : movie.status === "ended" ? "Đã kết thúc" : "Sắp chiếu"}</span>
                </div>
                <div className="movie-card__content">
                  <h3>{movie.title}</h3>
                  <p>{Array.isArray(movie.genre) ? movie.genre.join(" · ") : "Phim mới tại REDCINE"}</p>
                  <div className="movie-card__meta">
                    <span>{movie.duration ? `${movie.duration} phút` : "Phim điện ảnh"}</span>
                    <Button variant="outline" disabled title="Chức năng chi tiết thuộc luồng TV3">Chi tiết</Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="cta-panel page-container">
        <div><span className="eyebrow">TÀI KHOẢN CỦA BẠN</span><h2>Sẵn sàng cho suất chiếu tiếp theo?</h2></div>
        <Link className="button button--outline" to="/my-tickets">Xem vé của tôi <span aria-hidden="true">→</span></Link>
      </section>
    </>
  );
};

export default HomePage;
