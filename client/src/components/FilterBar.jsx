const GENRES = ["Hành động", "Tình cảm", "Kinh dị", "Khoa học viễn tưởng", "Hình sự", "Hài", "Âm nhạc", "Phiêu lưu"];

const fieldClass = "filter-control";
const labelClass = "filter-label";

const FilterBar = ({ genre = "", date = "", onChange, onClear }) => (
  <div className="filter-bar">
    <div>
      <label htmlFor="filter-genre" className={labelClass}>
        Thể loại
      </label>
      <select id="filter-genre" value={genre} onChange={(e) => onChange({ genre: e.target.value })} className={fieldClass}>
        <option value="">Mọi thể loại</option>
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
    <button type="button" onClick={onClear} className="button button--outline button--small">
      Xóa bộ lọc
    </button>
  </div>
);

export default FilterBar;