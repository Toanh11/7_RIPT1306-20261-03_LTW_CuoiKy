import { Link, useParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import ShowtimeList from "../components/ShowtimeList";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const STATUS_LABEL = { nowShowing: "Đang chiếu", comingSoon: "Sắp chiếu", ended: "Đã kết thúc" };

// youtubeId có thể là mã 11 ký tự hoặc cả đường dẫn YouTube; lấy ra mã.
const toYoutubeId = (value = "") => value.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)?.[1] ?? value.trim();

const linkButton = "rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600";

const MovieDetailPage = () => {
  const { id } = useParams();
  const movieQuery = useFetch((config) => movieService.getMovieById(id, config), [id]);
  const showtimeQuery = useFetch((config) => showtimeService.getShowtimes({ movieId: id }, config), [id]);

  if (movieQuery.loading) return <Spinner />;

  const movie = movieQuery.data?.movie;
  const notFound = !movie || [400, 404].includes(movieQuery.error?.status);

  if (movieQuery.error && !notFound) {
    return (
      <div role="alert" className="py-12 text-center">
        <p className="text-red-600 dark:text-red-400">{movieQuery.error.message}</p>
        <button type="button" onClick={movieQuery.refetch} className={`mt-3 ${linkButton}`}>
          Thử lại
        </button>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState title="Không tìm thấy phim" message="Phim không tồn tại hoặc đã ngừng hoạt động." icon="🔍">
        <Link to="/" className={linkButton}>
          Về trang chủ
        </Link>
      </EmptyState>
    );
  }

  const { title, genre = [], duration, description, posterUrl, youtubeId, status, releaseDate } = movie;
  const showtimes = showtimeQuery.data?.showtimes ?? [];

  let showtimeContent;
  if (showtimeQuery.loading) {
    showtimeContent = <Spinner size="sm" label="Đang tải suất chiếu..." />;
  } else if (showtimeQuery.error) {
    showtimeContent = (
      <div role="alert" className="py-6 text-center">
        <p className="text-red-600 dark:text-red-400">{showtimeQuery.error.message}</p>
        <button type="button" onClick={showtimeQuery.refetch} className={`mt-3 ${linkButton}`}>
          Thử lại
        </button>
      </div>
    );
  } else if (showtimes.length === 0) {
    showtimeContent = <EmptyState title="Chưa có suất chiếu" message="Hãy quay lại sau khi rạp cập nhật lịch chiếu." icon="🎟️" />;
  } else {
    showtimeContent = <ShowtimeList showtimes={showtimes} />;
  }

  return (
    <article className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/" className="mb-4 inline-block text-sm text-red-500 hover:underline">
        ← Về trang chủ
      </Link>

      <div className="grid gap-6 md:grid-cols-[260px_1fr]">
        <div className="aspect-[2/3] overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-700">
          {posterUrl ? (
            <img src={posterUrl} alt={`Poster phim ${title}`} className="h-full w-full object-cover" />
          ) : (
            <div role="img" aria-label={`Chưa có poster phim ${title}`} className="flex h-full items-center justify-center text-6xl">
              🎬
            </div>
          )}
        </div>

        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            {STATUS_LABEL[status] && (
              <span className="rounded bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">{STATUS_LABEL[status]}</span>
            )}
            {genre.length > 0 && <span>{genre.join(", ")}</span>}
            {duration && <span>· {duration} phút</span>}
            {releaseDate && <span>· Khởi chiếu {new Date(releaseDate).toLocaleDateString("vi-VN")}</span>}
          </div>
          {description && <p className="mt-4 whitespace-pre-line text-gray-700 dark:text-gray-200">{description}</p>}

          <h2 className="mb-2 mt-6 text-lg font-semibold text-gray-900 dark:text-gray-100">Trailer</h2>
          {youtubeId ? (
            <iframe
              className="aspect-video w-full rounded-lg"
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(toYoutubeId(youtubeId))}`}
              title={`Trailer phim ${title}`}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">Phim chưa có trailer.</p>
          )}
        </div>
      </div>

      <section className="mt-8" aria-labelledby="showtimes-heading">
        <h2 id="showtimes-heading" className="mb-3 text-xl font-semibold text-gray-900 dark:text-gray-100">
          Lịch chiếu
        </h2>
        {showtimeContent}
      </section>
    </article>
  );
};

export default MovieDetailPage;