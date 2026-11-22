import MovieCard from "./MovieCard";

const MovieGrid = ({ movies = [] }) => (
  <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
    {movies.map((movie) => (
      // key = _id: định danh ổn định từ database -> React cập nhật đúng thẻ khi danh sách đổi
      <li key={movie._id}>
        <MovieCard movie={movie} />
      </li>
    ))}
  </ul>
);

export default MovieGrid;