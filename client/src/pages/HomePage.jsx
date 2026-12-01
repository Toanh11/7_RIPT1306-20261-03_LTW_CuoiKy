import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { movieService } from "../services";
import MovieGrid from "../components/MovieGrid";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import AsyncContent from "../components/AsyncContent";
import EmptyState from "../components/EmptyState";

// Hai mục xếp dọc trên cùng một trang: đang chiếu ở trên, sắp chiếu ở dưới
const SECTIONS = [
  { status: "nowShowing", title: "Phim đang chiếu", emptyTitle: "Chưa có phim đang chiếu" },
  { status: "comingSoon", title: "Phim sắp chiếu", emptyTitle: "Chưa có phim sắp chiếu" },
];
const PREVIEW_COUNT = 8; // 4 cột x 2 hàng, bấm "Xem tất cả" để mở hết
const FETCH_LIMIT = 50;

const MovieSection = ({ status, title, emptyTitle, search, genre, date, hasFilter, onClear }) => {
  const [showAll, setShowAll] = useState(false);

  const { data, loading, error, refetch } = useFetch(
    (config) => movieService.getMovies({ status, search, genre, date, page: 1, limit: FETCH_LIMIT }, config),
    [status, search, genre, date]
  );

  const movies = data?.movies ?? [];
  const visible = showAll ? movies : movies.slice(0, PREVIEW_COUNT);

  return (
    <div className="movie-section">
      <div className="section-head">
        <div className="section-title"><h2>{title}</h2></div>
        {movies.length > PREVIEW_COUNT && (
          <button type="button" className="link-button section-head__more" aria-expanded={showAll} onClick={() => setShowAll((open) => !open)}>
            {showAll ? "Thu gọn" : "Xem tất cả"} <ArrowRight className="icon" size={16} />
          </button>
        )}
      </div>

      <AsyncContent
        loading={loading}
        error={error}
        onRetry={refetch}
        isEmpty={movies.length === 0}
        empty={
          hasFilter ? (
            <EmptyState title="Không tìm thấy phim phù hợp" description="Hãy thử từ khóa hoặc bộ lọc khác.">
              <button type="button" onClick={onClear} className="btn">Xóa bộ lọc</button>
            </EmptyState>
          ) : (
            <EmptyState title={emptyTitle} description="Phim sẽ xuất hiện ở đây khi rạp cập nhật lịch chiếu." />
          )
        }
      >
        <MovieGrid movies={visible} />
      </AsyncContent>
    </div>
  );
};

const HomeContent = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0); // đổi để dựng lại ô tìm kiếm khi bấm "Xóa bộ lọc"

  const search = searchParams.get("search") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const date = searchParams.get("date") ?? "";
  const hasFilter = Boolean(search || genre || date);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams({});
    setResetKey((key) => key + 1);
  };

  return (
    <>
      <section className="hero-banner">
        <div className="hero-banner__orb hero-banner__orb--one" />
        <div className="hero-banner__orb hero-banner__orb--two" />
        <div className="page-container hero-banner__content">
          <span className="eyebrow">TRẢI NGHIỆM ĐIỆN ẢNH</span>
          <h1>Xem phim đỉnh,<br /><span>đặt vé trong 30 giây</span></h1>
          <p>Chọn phim, chọn suất, chọn ghế yêu thích — mọi thứ gọn gàng trên một màn hình.</p>
          <a className="button button--primary" href="#movie-list">Đặt vé ngay <ArrowRight className="icon" size={16} /></a>
        </div>
      </section>

      <section id="movie-list" className="page-container section-block">
        <div className="mb-6 flex flex-wrap items-end gap-3">
          <SearchBar key={resetKey} initialValue={search} onSearch={(term) => updateParams({ search: term })} />
          <div className="ml-auto">
            <FilterBar genre={genre} date={date} onChange={(changes) => updateParams(changes)} onClear={clearFilters} />
          </div>
        </div>

        {SECTIONS.map((section) => (
          <MovieSection
            key={section.status}
            {...section}
            search={search}
            genre={genre}
            date={date}
            hasFilter={hasFilter}
            onClear={clearFilters}
          />
        ))}
      </section>
    </>
  );
};

// Admin vào trang chủ thì chuyển sang khu quản trị
const HomePage = () => {
  const { user } = useAuth();
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  return <HomeContent />;
};

export default HomePage;