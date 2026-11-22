import { useState, useEffect, useRef } from "react";
import { useDebounce } from "../hooks/useDebounce";

const SearchBar = ({ initialValue = "", onSearch }) => {
  const [text, setText] = useState(initialValue);
  const debounced = useDebounce(text, 400);

  const lastSent = useRef(initialValue.trim());

  useEffect(() => {
    const term = debounced.trim();
    if (term !== lastSent.current) {
      lastSent.current = term;
      onSearch(term);
    }
  }, [debounced, onSearch]);

  return (
    <div role="search" className="w-full sm:max-w-xs">
      <label htmlFor="movie-search" className="sr-only">
        Tìm phim theo tên
      </label>
      <input
        id="movie-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tìm phim theo tên..."
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
      />
    </div>
  );
};

export default SearchBar;