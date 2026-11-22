const GENRES = ["Hành động", "Tình cảm", "Kinh dị", "Khoa học viễn tưởng", "Hình sự", "Hài", "Âm nhạc", "Phiêu lưu"];

const fieldClass =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100";
const labelClass = "mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300";

const FilterBar = ({ genre = "", date = "", onChange, onClear }) => (
  <div className="flex flex-wrap items-end gap-3">
    <div>
      <label htmlFor="filter-genre" className={labelClass}>
        Thể loại
      </label>
      <select id="filter-genre" value={genre} onChange={(e) => onChange({ genre: e.target.value })} className={fieldClass}>
        <option value="">Tất cả</option>
        {GENRES.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
    </div>

    <div>
      <label htmlFor="filter-date" className={labelClass}>
        Ngày chiếu
      </label>
      <input id="filter-date" type="date" value={date} onChange={(e) => onChange({ date: e.target.value })} className={fieldClass} />
    </div>

    <button
      type="button"
      onClick={onClear}
      className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
    >
      Xóa bộ lọc
    </button>
  </div>
);

export default FilterBar;