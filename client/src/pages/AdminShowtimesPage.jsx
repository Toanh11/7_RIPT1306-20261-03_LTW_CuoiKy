import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import { roomService } from "../services/roomService";
import ShowtimeForm from "../components/ShowtimeForm";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const AdminShowtimesPage = () => {
  const showtimesQuery = useFetch((config) => showtimeService.getShowtimes({}, config), []);
  const moviesQuery = useFetch((config) => movieService.getMovies({ limit: 100 }, config), []);
  const roomsQuery = useFetch((config) => roomService.getRooms({ limit: 100 }, config), []);

  const [form, setForm] = useState(null); // null | { showtime: null } (thêm) | { showtime } (sửa giá)
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmId, setConfirmId] = useState(null); // suất đang chờ xác nhận hủy
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const movies = (moviesQuery.data?.movies ?? []).filter((movie) => movie.isActive !== false);
  const rooms = (roomsQuery.data?.rooms ?? []).filter((room) => room.isActive !== false);
  const showtimes = showtimesQuery.data?.showtimes ?? [];

  const openForm = (showtime = null) => {
    setForm({ showtime });
    setFormError(null);
    setNotice("");
    setActionError("");
  };

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setFormError(null);
    try {
      if (form.showtime) await showtimeService.updateShowtime(form.showtime._id, payload);
      else await showtimeService.createShowtime(payload);
      setNotice(form.showtime ? "Đã cập nhật giá suất chiếu" : "Đã tạo suất chiếu");
      setForm(null);
      showtimesQuery.refetch();
    } catch (err) {
      setFormError(err); // 400: err.errors; 409: err.data.conflict, hiển thị ngay trên form
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelShowtime = async (id) => {
    setActionError("");
    try {
      await showtimeService.cancelShowtime(id);
      setNotice("Đã hủy suất chiếu");
      showtimesQuery.refetch();
    } catch (err) {
      setNotice("");
      setActionError(err.message);
    } finally {
      setConfirmId(null);
    }
  };

  let tableContent;
  if (showtimesQuery.loading) {
    tableContent = <Spinner />;
  } else if (showtimesQuery.error) {
    tableContent = (
      <div role="alert" className="py-8 text-center">
        <p className="text-red-600 dark:text-red-400">{showtimesQuery.error.message}</p>
        <button type="button" onClick={showtimesQuery.refetch} className="mt-3 rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">
          Thử lại
        </button>
      </div>
    );
  } else if (showtimes.length === 0) {
    tableContent = <EmptyState title="Chưa có suất chiếu nào" message="Bấm «Thêm suất chiếu» để tạo suất đầu tiên." />;
  } else {
    tableContent = (
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
            <tr>
              <th scope="col" className="px-3 py-2">Phim</th>
              <th scope="col" className="px-3 py-2">Phòng</th>
              <th scope="col" className="px-3 py-2">Bắt đầu</th>
              <th scope="col" className="px-3 py-2">Kết thúc</th>
              <th scope="col" className="px-3 py-2">Giá thường / VIP</th>
              <th scope="col" className="px-3 py-2">Thao tác</th>
            </tr>
          </thead>
          <tbody className="text-gray-900 dark:text-gray-100">
            {showtimes.map((showtime) => (
              <tr key={showtime._id} className="border-t border-gray-200 dark:border-gray-700">
                <td className="px-3 py-2">{showtime.movieId?.title}</td>
                <td className="px-3 py-2">{showtime.roomId?.name}</td>
                <td className="px-3 py-2">{formatDateTime(showtime.startTime)}</td>
                <td className="px-3 py-2">{formatDateTime(showtime.endTime)}</td>
                <td className="px-3 py-2">
                  {money(showtime.priceNormal)} / {money(showtime.priceVip)}
                </td>
                <td className="px-3 py-2">
                  {confirmId === showtime._id ? (
                    <span className="flex items-center gap-2">
                      <button type="button" onClick={() => handleCancelShowtime(showtime._id)} className="rounded bg-red-500 px-2 py-1 text-xs text-white hover:bg-red-600">
                        Xác nhận hủy
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)} className="rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-600">
                        Quay lại
                      </button>
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <button type="button" onClick={() => openForm(showtime)} className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800">
                        Sửa giá
                      </button>
                      <button type="button" onClick={() => setConfirmId(showtime._id)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950">
                        Hủy suất
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Quản lý suất chiếu</h1>
        <button type="button" onClick={() => openForm()} className="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">
          + Thêm suất chiếu
        </button>
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {actionError}
        </p>
      )}

      {form && (
        <div className="mb-6">
          <ShowtimeForm
            key={form.showtime?._id ?? "new"}
            movies={movies}
            rooms={rooms}
            showtime={form.showtime}
            error={formError}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => setForm(null)}
          />
        </div>
      )}

      {tableContent}
    </section>
  );
};

export default AdminShowtimesPage;