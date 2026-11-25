const GENRES = ["Hành động", "Tình cảm", "Kinh dị", "Khoa học viễn tưởng", "Hình sự", "Hài", "Âm nhạc", "Phiêu lưu"];

const FilterBar = ({ genre = "", date = "", onChange, onClear }) => (
  <div className="flex flex-wrap items-end gap-3">
    <div className="flex flex-col">
      <label htmlFor="filter-genre" className="lbl">
        Thể loại
      </label>
      <select id="filter-genre" value={genre} onChange={(e) => onChange({ genre: e.target.value })} className="field">
        <option value="">Mọi thể loại</option>
        {GENRES.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
    </div>
    <div className="flex flex-col">
      <label htmlFor="filter-date" className="lbl">
        Ngày chiếu
      </label>
      <input id="filter-date" type="date" value={date} onChange={(e) => onChange({ date: e.target.value })} className="field" />
    </div>
    <button type="button" onClick={onClear} className="btn g">
      Xóa bộ lọc
    </button>
  </div>
);

export default FilterBar;