import { useRef, useState } from "react";
import { checkInService } from "../services/checkInService";
import { useToast } from "../components/Toast";

const CODE_REGEX = /^[A-F0-9]{24}$/;
const STATUS_LABEL = { valid: "Hợp lệ", used: "Đã sử dụng", cancelled: "Đã hủy" };

const formatTime = (value) => (value ? new Date(value).toLocaleString("vi-VN") : "—");

export default function AdminCheckInPage() {
  const { showToast, showError } = useToast();
  const inputRef = useRef(null);
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [result, setResult] = useState(null); // { valid, reason, ticket }
  const [error, setError] = useState(null);
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const normalized = code.trim().toUpperCase();

  const handleLookup = async (event) => {
    event.preventDefault();
    setResult(null);
    setError(null);

    if (!normalized) return setFieldError("Vui lòng nhập mã vé");
    if (!CODE_REGEX.test(normalized)) return setFieldError("Mã vé gồm 24 ký tự chữ và số (0-9, A-F)");
    setFieldError("");

    setChecking(true);
    try {
      setResult(await checkInService.lookup(normalized));
    } catch (err) {
      setError(err.message || "Không kiểm tra được vé");
    } finally {
      setChecking(false);
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await checkInService.confirm(normalized, "code");
      showToast("Check-in thành công", "success");
      setResult(await checkInService.lookup(normalized)); // làm mới: vé giờ là "used"
    } catch (err) {
      showError(err, "Không check-in được vé");
      try {
        setResult(await checkInService.lookup(normalized)); // vé có thể vừa bị quét ở máy khác
      } catch {
        /* giữ nguyên kết quả cũ */
      }
    } finally {
      setConfirming(false);
    }
  };

  const handleNext = () => {
    setCode("");
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  };

  const ticket = result?.ticket;

  return (
    <section className="box">
      <h2>Check-in vé</h2>
      <p className="muted">Nhập mã vé (hoặc dán mã từ QR) để kiểm tra, rồi xác nhận cho khách vào rạp.</p>

      <form onSubmit={handleLookup} noValidate>
        <label className="lbl" htmlFor="ticketCode">Mã vé</label>
        <input
          id="ticketCode"
          ref={inputRef}
          className="field"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Ví dụ: 3F9A1C0B7D2E4A56B8C1D0E2"
          autoComplete="off"
          autoFocus
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? "ticketCode-error" : undefined}
        />
        {fieldError && (
          <p id="ticketCode-error" className="alert" role="alert">{fieldError}</p>
        )}
        <div className="actions">
          <button className="btn" type="submit" disabled={checking}>
            {checking ? "Đang kiểm tra..." : "Kiểm tra"}
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {error && <p className="alert" role="alert">{error}</p>}

        {ticket && (
          <div className="checkin-result" data-valid={result.valid}>
            <h3 className="checkin-result__title">
              {result.valid ? "Vé hợp lệ" : `Không hợp lệ: ${result.reason}`}
            </h3>
            <dl className="checkin-result__list">
              <dt>Trạng thái</dt><dd>{STATUS_LABEL[ticket.status] ?? ticket.status}</dd>
              <dt>Phim</dt><dd>{ticket.movie ?? "—"}</dd>
              <dt>Phòng</dt><dd>{ticket.room ?? "—"}</dd>
              <dt>Suất chiếu</dt><dd>{formatTime(ticket.startTime)} – {formatTime(ticket.endTime)}</dd>
              <dt>Ghế</dt><dd>{ticket.seatLabel} ({ticket.seatType})</dd>
              {ticket.usedAt && (<><dt>Đã dùng lúc</dt><dd>{formatTime(ticket.usedAt)}</dd></>)}
            </dl>
            <div className="actions">
              {result.valid && (
                <button className="btn" type="button" onClick={handleConfirm} disabled={confirming}>
                  {confirming ? "Đang xử lý..." : "Xác nhận cho vào"}
                </button>
              )}
              <button className="btn g" type="button" onClick={handleNext}>Quét vé tiếp theo</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}