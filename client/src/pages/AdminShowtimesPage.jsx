import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import { roomService } from "../services/roomService";
import ShowtimeForm from "../components/ShowtimeForm";
import Modal from "../components/Modal";
import EmptyState from "../components/EmptyState";
import AsyncContent from "../components/AsyncContent";
import { useToast } from "../hooks/useToast";

const formatDateTime = (value) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const AdminShowtimesPage = () => {
  const showtimesQuery = useFetch((config) => showtimeService.getShowtimes({ includePast: true }, config), []);
  const moviesQuery = useFetch((config) => movieService.getMovies({ limit: 100 }, config), []);
  const roomsQuery = useFetch((config) => roomService.getRooms({ limit: 100 }, config), []);
  const lookupError = moviesQuery.error || roomsQuery.error;
  const lookupLoading = moviesQuery.loading || roomsQuery.loading;
  const retryLookups = () => {
    moviesQuery.refetch();
    roomsQuery.refetch();
  };

  const [form, setForm] = useState(null); // null | { showtime: null } (thêm) | { showtime } (sửa giá)
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [toCancel, setToCancel] = useState(null); // suất đang chờ xác nhận hủy
  const [now] = useState(() => Date.now()); // thời điểm mở trang (tránh gọi Date.now() khi render)
  const { showToast, showError } = useToast();

  const movies = (moviesQuery.data?.movies ?? []).filter((movie) => movie.isActive !== false);
  const rooms = (roomsQuery.data?.rooms ?? []).filter((room) => room.isActive !== false);
  const showtimes = [...(showtimesQuery.data?.showtimes ?? [])].sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  const isPast = (showtime) => new Date(showtime.startTime).getTime() < now;

  const openForm = (showtime = null) => {
    setForm({ showtime });
    setFormError(null);
  };

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setFormError(null);
    try {
      if (form.showtime) await showtimeService.updateShowtime(form.showtime._id, payload);
      else await showtimeService.createShowtime(payload);
      showToast(form.showtime ? "Đã cập nhật giá suất chiếu" : "Đã tạo suất chiếu");
      setForm(null);
      showtimesQuery.refetch();
    } catch (err) {
      setFormError(err); // 400: err.errors; 409: err.data.conflict, hiển thị ngay trên form
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    const target = toCancel;
    setToCancel(null);
    try {
      await showtimeService.cancelShowtime(target._id);
      showToast("Đã hủy suất chiếu");
      showtimesQuery.refetch();
    } catch (err) {
      showError(err);
    }
  };

  const tableContent = (
    <AsyncContent
      loading={showtimesQuery.loading}
      error={showtimesQuery.error}
      onRetry={showtimesQuery.refetch}
      isEmpty={showtimes.length === 0}
      empty={<EmptyState title="Chưa có suất chiếu nào" description="Bấm «Thêm suất chiếu» để tạo suất đầu tiên." />}
    >
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th scope="col">Phim</th>
              <th scope="col">Phòng</th>
              <th scope="col">Bắt đầu</th>
              <th scope="col">Kết thúc</th>
              <th scope="col">Giá thường / VIP</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {showtimes.map((showtime) => (
              <tr key={showtime._id}>
                <td>{showtime.movieId?.title}</td>
                <td>{showtime.roomId?.name}</td>
                <td>{formatDateTime(showtime.startTime)}</td>
                <td>{formatDateTime(showtime.endTime)}</td>
                <td>
                  {money(showtime.priceNormal)} / {money(showtime.priceVip)}
                </td>
                <td>
                  <span className={`st ${isPast(showtime) ? "x" : ""}`}>{isPast(showtime) ? "Đã chiếu" : "Sắp chiếu"}</span>
                </td>
                <td>
                  <div className="actions">
                    <button type="button" onClick={() => openForm(showtime)} className="btn g sm" disabled={isPast(showtime)}>
                      Sửa giá
                    </button>
                    <button type="button" onClick={() => setToCancel(showtime)} className="btn danger sm" disabled={isPast(showtime)}>
                      Hủy suất
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AsyncContent>
  );

  return (
    <section>
      <div className="ln" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Quản lý suất chiếu</h2>
        <button type="button" onClick={() => openForm()} className="btn sm" disabled={!!lookupError || lookupLoading}>
          + Thêm mới
        </button>
      </div>

      {tableContent}
      {lookupError && (
        <p role="alert" className="alert">
          Không tải được danh sách phim/phòng.{" "}
          <button type="button" className="btn sm" onClick={retryLookups}>Thử lại</button>
        </p>
      )}
      {form && (
        <Modal title={form.showtime ? "Sửa giá suất chiếu" : "Thêm suất chiếu"} wide onClose={() => setForm(null)}>
          <ShowtimeForm
            movies={movies}
            rooms={rooms}
            showtime={form.showtime}
            error={formError}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => setForm(null)}
          />
        </Modal>
      )}

      {toCancel && (
        <Modal title="Xác nhận hủy suất chiếu" onClose={() => setToCancel(null)}>
          <h2>Xác nhận</h2>
          <p className="muted">
            Hủy suất «{toCancel.movieId?.title}» lúc {formatDateTime(toCancel.startTime)}? Hành động không thể hoàn tác.
          </p>
          <div className="actions" style={{ justifyContent: "flex-end" }}>
            <button type="button" onClick={() => setToCancel(null)} className="btn g">
              Hủy bỏ
            </button>
            <button type="button" onClick={confirmCancel} className="btn">
              Đồng ý
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
};

export default AdminShowtimesPage;