const getPages = (page, totalPages) => {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

const base = "rounded-md border px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-40";
const normal = "border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700";
const active = "border-red-500 bg-red-500 text-white";

const Pagination = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Phân trang" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className={`${base} ${normal}`}>
        Trước
      </button>

      {getPages(page, totalPages).map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? "page" : undefined}
          onClick={() => onPageChange(p)}
          className={`${base} ${p === page ? active : normal}`}
        >
          {p}
        </button>
      ))}

      <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className={`${base} ${normal}`}>
        Sau
      </button>
    </nav>
  );
};

export default Pagination;