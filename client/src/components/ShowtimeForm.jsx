import { useState } from "react";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });

const fieldClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100";
const labelClass = "mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200";

const ShowtimeForm = ({ movies = [], rooms = [], showtime = null, error = null, submitting = false, onSubmit, onCancel }) => {
  const isEdit = Boolean(showtime);
  const [movieId, setMovieId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [priceNormal, setPriceNormal] = useState(showtime ? String(showtime.priceNormal) : "90000");
  const [priceVip, setPriceVip] = useState(showtime ? String(showtime.priceVip) : "120000");
  const [localError, setLocalError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    setLocalError("");

    if (!(Number(priceNormal) > 0) || !(Number(priceVip) > 0)) {
      setLocalError("Giá vé phải lớn hơn 0");
      return;
    }
    if (isEdit) {
      onSubmit({ priceNormal: Number(priceNormal), priceVip: Number(priceVip) });
      return;
    }
    if (!movieId || !roomId || !startTime) {
      setLocalError("Vui lòng chọn phim, phòng và giờ bắt đầu");
      return;
    }
    // Ô datetime-local không có múi giờ; ghép +07:00 vì rạp hoạt động theo giờ Việt Nam.
    onSubmit({ movieId, roomId, startTime: `${startTime}:00+07:00`, priceNormal: Number(priceNormal), priceVip: Number(priceVip) });
  };

  const conflict = error?.data?.conflict;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-lg border border-gray-200 p-4 dark:border-gray-700">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{isEdit ? "Sửa giá suất chiếu" : "Thêm suất chiếu"}</h2>

      {(error || localError) && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          <p className="font-medium">{localError || error.message}</p>
          {conflict && (
            <p className="mt-1">
              Trùng với suất phim «{conflict.movie ?? "không rõ"}»: {formatDateTime(conflict.startTime)} – {formatDateTime(conflict.endTime)}
            </p>
          )}
          {!localError && error?.errors?.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {error.errors.map((item) => (
                <li key={`${item.field}-${item.message}`}>{item.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isEdit ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {showtime.movieId?.title} · {showtime.roomId?.name} · {formatDateTime(showtime.startTime)}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="st-movie" className={labelClass}>
              Phim
            </label>
            <select id="st-movie" value={movieId} onChange={(e) => setMovieId(e.target.value)} className={fieldClass}>
              <option value="">-- Chọn phim --</option>
              {movies.map((movie) => (
                <option key={movie._id} value={movie._id}>
                  {movie.title} ({movie.duration} phút)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="st-room" className={labelClass}>
              Phòng chiếu
            </label>
            <select id="st-room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className={fieldClass}>
              <option value="">-- Chọn phòng --</option>
              {rooms.map((room) => (
                <option key={room._id} value={room._id}>
                  {room.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="st-start" className={labelClass}>
              Giờ bắt đầu
            </label>
            <input id="st-start" type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={fieldClass} />
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="st-normal" className={labelClass}>
            Giá ghế thường (₫)
          </label>
          <input id="st-normal" type="number" min="1" value={priceNormal} onChange={(e) => setPriceNormal(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="st-vip" className={labelClass}>
            Giá ghế VIP (₫)
          </label>
          <input id="st-vip" type="number" min="1" value={priceVip} onChange={(e) => setPriceVip(e.target.value)} className={fieldClass} />
        </div>
      </div>

      <div className="flex gap-2">
        <button type="submit" disabled={submitting} className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600 disabled:opacity-50">
          {submitting ? "Đang lưu..." : "Lưu"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800">
          Đóng
        </button>
      </div>
    </form>
  );
};

export default ShowtimeForm;