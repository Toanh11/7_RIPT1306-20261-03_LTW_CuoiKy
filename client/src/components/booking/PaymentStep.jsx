import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { fm } from "./format";

// Bước 4 (mô phỏng): chỉ hiển thị mã QR thanh toán, KHÔNG thanh toán thật.
// Bấm nút bên dưới coi như thanh toán thành công, khi đó mới tạo vé.
const PaymentStep = ({ booking, total, busy, onBack, onPaid }) => {
  // Nội dung QR chỉ mang tính minh họa (mã đơn + số tiền), không phải mã ngân hàng thật
  const payload = `ANTCINEMA|PAY|${booking.bookingCode ?? booking._id}|${total}`;

  return (
    <div className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Thanh toán</h2>
          <p className="text-xs text-neutral-400">Quét mã QR để thanh toán đơn đặt vé</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-sm transition hover:border-red-400 disabled:opacity-40"
        >
          <ArrowLeft className="icon" size={16} /> Quay lại
        </button>
      </div>

      <div className="grid justify-items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-6">
        <div className="rounded-2xl bg-white p-4">
          <QRCodeSVG value={payload} size={220} level="M" marginSize={0} />
        </div>
        <div className="text-center">
          <p className="text-sm text-neutral-400">Số tiền cần thanh toán</p>
          <p className="text-3xl font-extrabold text-red-400">{fm(total)}</p>
          {booking.bookingCode && (
            <p className="mt-1 text-xs text-neutral-400">
              Mã đơn: <b className="text-neutral-200">{booking.bookingCode}</b>
            </p>
          )}
        </div>
        <p className="max-w-sm text-center text-xs italic text-neutral-400">
          Đây là mã QR minh họa, hệ thống không thanh toán thật. Bấm nút bên dưới để xác nhận đã thanh toán.
        </p>
      </div>

      <button
        type="button"
        onClick={onPaid}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-green-500 to-green-700 py-3 font-semibold text-white shadow-lg shadow-green-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <CheckCircle2 size={18} />
        {busy ? "Đang xử lý…" : "Xác nhận thanh toán thành công"}
      </button>
    </div>
  );
};

export default PaymentStep;