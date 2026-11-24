import { Link } from "react-router-dom";
import Poster from "./Poster";

const MovieCard = ({ movie }) => {
  const { _id, title, genre = [], duration } = movie;
  const info = [genre.join(", "), duration ? `${duration} phút` : ""].filter(Boolean).join(" · ");

  return (
    <Link to={`/movies/${_id}`} className="card">
      <Poster movie={movie} />
      <h3>{title}</h3>
      {info && <small>{info}</small>}
      <span className="more">Xem chi tiết →</span>
    </Link>
  );
};

export default MovieCard;