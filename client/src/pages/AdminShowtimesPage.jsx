import { useEffect, useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { movieService, showtimeService } from "../services";
import { roomService } from "../services/roomService";
import ShowtimeForm from "../components/ShowtimeForm";
import Modal from "../components/Modal";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";

const formatDateTime = (value) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const AdminShowtimesPage = () => {
  const showtimesQuery = useFetch((config) => showtimeService.getShowtimes({}, config), []);
  const moviesQuery = useFetch((config) => movieService.getMovies({ limit: 100 }, config), []);
  const roomsQuery = useFetch((config) => roomService.getRooms({ limit: 100 }, config), []);

  const [form, setForm] = useState(null); // null | { showtime: null } (thêm) | { showtime } (sửa giá)
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [toCancel, setToCancel] = useState(null); // suất đang chờ xác nhận hủy
  const [notice, setNotice] = useState("");

  // Thông báo tự tắt sau 2,8 giây (cleanup hủy hẹn giờ khi đổi thông báo hoặc rời trang).
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  const movies = (moviesQuery.data?.movies ?? []).filter((movie) => movie.isActive !== false);
  const rooms = (roomsQuery.data?.rooms ?? []).filter((room) => room.isActive !== false);
  const showtimes = showtimesQuery.data?.showtimes ?? [];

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
      setNotice(form.showtime ? "Đã cập nhật giá suất chiếu" : "Đã tạo suất chiếu");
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
      setNotice("Đã hủy suất chiếu");
      showtimesQuery.refetch();
    } catch (err) {
      setNotice(err.message);
    }
  };

  let tableContent;
  if (showtimesQuery.loading) {
    tableContent = <Spinner />;
  } else if (showtimesQuery.error) {
    tableContent = (
      <div role="alert" className="center">
        <p className="alert" style={{ display: "inline-block" }}>{showtimesQuery.error.message}</p>
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={showtimesQuery.refetch} className="btn">
            Thử lại
          </button>
        </div>
      </div>
    );
  } else if (showtimes.length === 0) {
    tableContent = <EmptyState title="Chưa có suất chiếu nào" message="Bấm «Thêm mới» để tạo suất đầu tiên." icon="🎟️" />;
  } else {
    tableContent = (
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th scope="col">Phim</th>
              <th scope="col">Phòng</th>
              <th scope="col">Bắt đầu</th>
              <th scope="col">Kết thúc</th>
              <th scope="col">Giá thường / VIP</th>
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
                  <div className="actions">
                    <button type="button" onClick={() => openForm(showtime)} className="btn g sm">
                      Sửa giá
                    </button>
                    <button type="button" onClick={() => setToCancel(showtime)} className="btn danger sm">
                      Hủy suất
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section>
      <div className="ln" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Quản lý suất chiếu</h2>
        <button type="button" onClick={() => openForm()} className="btn sm">
          + Thêm mới
        </button>
      </div>

      {tableContent}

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

      {notice && (
        <div className="toast-wrap" role="status">
          <div className="ts">{notice}</div>
        </div>
      )}
    </section>
  );
};

export default AdminShowtimesPage;