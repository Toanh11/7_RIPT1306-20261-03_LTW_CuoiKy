import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Button from "../components/Button";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Spinner from "../components/Spinner";
import { useToast } from "../components/Toast";
import { ticketService } from "../services/ticketService";

const formatDate = (value) => {
  if (!value) return "Chưa có thông tin suất chiếu";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(value));
};

const formatMoney = (value) => new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
}).format(value || 0);

const MyTicketsPage = () => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const { showToast } = useToast();

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setResult(await ticketService.getMyTickets({ limit: 100 }));
    } catch (requestError) {
      setError(requestError.message || "Không thể tải vé của bạn");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const bookings = useMemo(() => {
    const groups = new Map();
    for (const ticket of result?.tickets || []) {
      const booking = ticket.bookingId || {};
      const bookingId = booking._id || ticket.bookingId || ticket._id;
      if (!groups.has(bookingId)) {
        groups.set(bookingId, {
          id: booking._id || bookingId,
          code: booking.bookingCode || String(bookingId).slice(-8).toUpperCase(),
          status: booking.status || "confirmed",
          totalPrice: booking.totalPrice,
          discountAmount: booking.discountAmount,
          voucherCode: booking.voucherCode,
          combos: booking.combos || [],
          showtime: ticket.showtimeId || {},
          tickets: [],
          customerName: booking.customerName,
          customerContact: booking.customerContact,
        });
      }
      groups.get(bookingId).tickets.push(ticket);
    }
    return [...groups.values()];
  }, [result]);
  const cancellationCutoffHours = result?.cancellationCutoffHours ?? 2;

  const requestCancel = (booking) => setCancelTarget(booking);
  const closeCancel = () => {
    if (!cancelLoading) setCancelTarget(null);
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await ticketService.cancel(cancelTarget.id);
      showToast("Đã hủy đơn vé");
      setCancelTarget(null);
      await loadTickets();
    } catch (requestError) {
      showToast(requestError.message || "Không thể hủy vé", "error");
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <section className="page-container section-block tickets-page">
      <div className="section-heading">
        <div><span className="eyebrow">HÀNH TRÌNH CỦA BẠN</span><h1>Vé của tôi</h1></div>
        <Button variant="outline" onClick={loadTickets}>Làm mới</Button>
      </div>
      <p className="page-intro">Mỗi ghế là một vé riêng. Mã QR trên vé được tạo từ ticketCode của bạn.</p>
      {loading && <Spinner label="Đang tải vé..." />}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {!loading && !error && !bookings.length && (
        <EmptyState title="Bạn chưa có vé nào" description="Vé sau khi đặt thành công sẽ xuất hiện tại đây." />
      )}
      {!loading && !error && (
        <div className="booking-list">
          {bookings.map((booking) => {
            const showtime = booking.showtime || {};
            const movie = showtime.movieId || {};
            const room = showtime.roomId || {};
            const canCancel = booking.status === "confirmed"
              && showtime.startTime
              && Date.now() < new Date(showtime.startTime).getTime()
                - cancellationCutoffHours * 60 * 60 * 1000;
            return (
              <article className="booking-card" key={booking.id}>
                <header className="booking-card__header">
                  <div>
                    <span className="eyebrow">MÃ ĐƠN</span>
                    <h2>{booking.code}</h2>
                  </div>
                  <span className={`status-pill status-pill--${booking.status}`}>
                    {booking.status === "confirmed" ? "Đã xác nhận" : "Đã hủy"}
                  </span>
                </header>
                <div className="booking-card__summary">
                  <div className="booking-card__poster">
                    {movie.posterUrl
                      ? <img src={movie.posterUrl} alt={`Poster ${movie.title || "phim"}`} />
                      : <span aria-hidden="true">R</span>}
                  </div>
                  <div className="booking-card__details">
                    <h3>{movie.title || "Suất chiếu REDCINE"}</h3>
                    <p>{formatDate(showtime.startTime)}</p>
                    <p>Phòng {room.name || "—"} · {booking.tickets.length} vé</p>
                    {booking.customerName && <p>Người nhận: {booking.customerName} · {booking.customerContact}</p>}
                    {booking.combos.length > 0 && <p>Combo: {booking.combos.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>}
                    {booking.voucherCode && <p>Mã giảm giá: {booking.voucherCode} · Giảm {formatMoney(booking.discountAmount)}</p>}
                    <strong>{formatMoney(booking.totalPrice)}</strong>
                  </div>
                  <Button
                    variant="outline"
                    disabled={!canCancel}
                    title={canCancel
                      ? "Hủy đơn đặt vé"
                      : `Chỉ có thể hủy trước giờ chiếu ít nhất ${cancellationCutoffHours} tiếng`}
                    onClick={() => requestCancel(booking)}
                  >
                    Hủy vé
                  </Button>
                </div>
                <div className="ticket-grid">
                  {booking.tickets.map((ticket) => (
                    <div className="ticket-card" key={ticket._id}>
                      <div className="ticket-card__info">
                        <span className="eyebrow">VÉ · GHẾ {ticket.seatLabel}</span>
                        <h4>{movie.title || "REDCINE"}</h4>
                        <p>{formatDate(showtime.startTime)}</p>
                        <p>Phòng {room.name || "—"} · {ticket.seatType === "vip" ? "Ghế VIP" : "Ghế thường"}</p>
                        <p className="ticket-card__code">Mã vé: <strong>{ticket.ticketCode}</strong></p>
                        <span className={`status-pill status-pill--${ticket.status}`}>
                          {ticket.status === "valid" ? "Còn hiệu lực" : ticket.status === "used" ? "Đã sử dụng" : "Đã hủy"}
                        </span>
                      </div>
                      {ticket.ticketCode && (
                        <div className="ticket-card__qr" aria-label={`Mã QR vé ${ticket.ticketCode}`}>
                          <QRCodeSVG value={ticket.ticketCode} size={112} level="M" includeMargin />
                          <small>Quét mã vé</small>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Xác nhận hủy vé"
        confirmLabel="Hủy đơn vé"
        loading={cancelLoading}
        onCancel={closeCancel}
        onConfirm={confirmCancel}
      >
        <p>Đơn <strong>{cancelTarget?.code}</strong> sẽ bị hủy cùng tất cả vé trong đơn. Thao tác này chỉ được phép trước giờ chiếu ít nhất {cancellationCutoffHours} tiếng.</p>
      </ConfirmDialog>
    </section>
  );
};

export default MyTicketsPage;
