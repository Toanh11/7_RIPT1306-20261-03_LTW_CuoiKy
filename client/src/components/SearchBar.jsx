import { useState, useEffect, useRef } from "react";
import { useDebounce } from "../hooks/useDebounce";

const SearchBar = ({ initialValue = "", onSearch }) => {
  const [text, setText] = useState(initialValue);
  const debounced = useDebounce(text, 400);
  const lastSent = useRef(initialValue.trim()); // từ khóa đã báo gần nhất, tránh báo lặp

  useEffect(() => {
    const term = debounced.trim();
    if (term !== lastSent.current) {
      lastSent.current = term;
      onSearch(term);
    }
  }, [debounced, onSearch]);

  return (
    <div role="search" className="search">
      <label htmlFor="movie-search" className="lbl">
        Tìm phim
      </label>
      <input
        id="movie-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tìm kiếm phim…"
        className="field"
      />
    </div>
  );
};

export default SearchBar;