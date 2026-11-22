import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { movieService } from "../services";
import MovieGrid from "../components/MovieGrid";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import Pagination from "../components/Pagination";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const TABS = [
  { value: "nowShowing", label: "Đang chiếu" },
  { value: "comingSoon", label: "Sắp chiếu" },
];
const PAGE_SIZE = 8; // 4 cột x 2 hàng

const HomePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0);

  const status = searchParams.get("status") === "comingSoon" ? "comingSoon" : "nowShowing";
  const search = searchParams.get("search") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const date = searchParams.get("date") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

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

  let content;
  if (loading) {
    content = <Spinner />;
  } else if (error) {
    content = (
      <div role="alert" className="py-12 text-center">
        <p className="text-red-600 dark:text-red-400">{error.message}</p>
        <button type="button" onClick={refetch} className="mt-3 rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">
          Thử lại
        </button>
      </div>
    );
  } else if (movies.length === 0) {
    content = hasFilter ? (
      <EmptyState title="Không tìm thấy phim phù hợp" message="Hãy thử từ khóa hoặc bộ lọc khác.">
        <button type="button" onClick={clearFilters} className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">
          Xóa bộ lọc
        </button>
      </EmptyState>
    ) : (
      <EmptyState title="Chưa có phim nào" message="Phim sẽ xuất hiện ở đây khi rạp cập nhật lịch chiếu." />
    );
  } else {
    content = (
      <>
        <MovieGrid movies={movies} />
        <Pagination page={page} totalPages={data?.totalPages ?? 1} onPageChange={(p) => updateParams({ page: String(p) }, { keepPage: true })} />
      </>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">{TABS.find((t) => t.value === status).label}</h1>

      <div role="tablist" aria-label="Loại phim" className="mb-4 inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            onClick={() => updateParams({ status: tab.value })}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
              status === tab.value ? "bg-red-500 text-white" : "text-gray-700 hover:bg-gray-200 dark:text-gray-200 dark:hover:bg-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SearchBar key={resetKey} initialValue={search} onSearch={(term) => updateParams({ search: term })} />
        <FilterBar genre={genre} date={date} onChange={(changes) => updateParams(changes)} onClear={clearFilters} />
      </div>

      {content}
    </section>
  );
};

export default HomePage;