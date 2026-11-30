import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { movieService } from "../services";
import MovieGrid from "../components/MovieGrid";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import Pagination from "../components/Pagination";
import AsyncContent from "../components/AsyncContent";
import EmptyState from "../components/EmptyState";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ArrowRight } from "lucide-react";

const TABS = [
  { value: "nowShowing", label: "Đang chiếu" },
  { value: "comingSoon", label: "Sắp chiếu" },
];
const PAGE_SIZE = 8; // 4 cột x 2 hàng

const HomeContent = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0);

  const status = searchParams.get("status") === "comingSoon" ? "comingSoon" : "nowShowing";
  const search = searchParams.get("search") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const date = searchParams.get("date") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  // Đổi bộ lọc thì về trang 1 (trừ khi chính là đổi trang).
  const updateParams = (changes, { keepPage = false } = {}) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (!keepPage) next.delete("page");
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams({ status });
    setResetKey((key) => key + 1);
  };

  const { data, loading, error, refetch } = useFetch(
    (config) => movieService.getMovies({ status, search, genre, date, page, limit: PAGE_SIZE }, config),
    [status, search, genre, date, page]
  );

  const movies = data?.movies ?? [];
  const hasFilter = Boolean(search || genre || date);

const content = (
  <AsyncContent
    loading={loading}
    error={error}
    onRetry={refetch}
    isEmpty={movies.length === 0}
    empty={
      hasFilter ? (
        <EmptyState title="Không tìm thấy phim phù hợp" description="Hãy thử từ khóa hoặc bộ lọc khác.">
          <button type="button" onClick={clearFilters} className="btn">
            Xóa bộ lọc
          </button>
        </EmptyState>
      ) : (
        <EmptyState title="Chưa có phim nào" description="Phim sẽ xuất hiện ở đây khi rạp cập nhật lịch chiếu." />
      )
    }
  >
    <MovieGrid movies={movies} />
    <Pagination
      page={page}
      totalPages={data?.totalPages ?? 1}
      onPageChange={(p) => updateParams({ page: String(p) }, { keepPage: true })}
    />
  </AsyncContent>
);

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
          <div className="section-title">
            <h2>{status === "comingSoon" ? "Phim sắp chiếu" : "Phim đang chiếu"}</h2>
          </div>
          <div className="mb-6 flex flex-wrap items-end gap-3">
          <div role="tablist" aria-label="Loại phim" className="movie-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={status === tab.value}
                onClick={() => updateParams({ status: tab.value })}
                className={status === tab.value ? "is-active" : ""}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <SearchBar key={resetKey} initialValue={search} onSearch={(term) => updateParams({ search: term })} />
          <div className="ml-auto">
            <FilterBar genre={genre} date={date} onChange={(changes) => updateParams(changes)} onClear={clearFilters} />
          </div>
        </div>

        {content}
      </section>
    </>
  );
};

// Admin không dùng trang chủ khách: đưa về khu quản trị (kể cả khi bấm Quay lại)
const HomePage = () => {
  const { user } = useAuth();
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  return <HomeContent />;
};

export default HomePage;