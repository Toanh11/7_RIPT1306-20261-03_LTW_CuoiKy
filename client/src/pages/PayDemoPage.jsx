import { useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import logo from "../assets/logo.png";
import { fm } from "../components/booking/format";

// Trang đích của mã QR ở bước thanh toán (mô phỏng, công khai, không đổi dữ liệu nào).
// Quét QR bằng điện thoại sẽ mở trang này và hiện thông báo thanh toán thành công.
const PayDemoPage = () => {
  const [params] = useSearchParams();
  const code = (params.get("code") ?? "").slice(0, 40);
  const amount = Number(params.get("amount"));
  const hasAmount = Number.isFinite(amount) && amount > 0;

  return (
    <section className="page-container section-block">
      <div className="mx-auto grid max-w-md gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-xl">
        <div className="flex items-center justify-center gap-3">
          <img src={logo} alt="ANT Cinema" className="h-12 w-12 object-contain" />
          <div className="text-left">
            <b className="text-lg">ANT Cinema</b>
            <p className="text-xs text-neutral-400">Cổng thanh toán minh họa</p>
          </div>
        </div>

        <hr className="border-white/10" />

        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-500/15 text-green-400">
          <CheckCircle2 size={48} strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-green-400">Thanh toán thành công</h1>
          <p className="mt-1 text-sm text-neutral-400">Cảm ơn bạn đã đặt vé tại ANT Cinema.</p>
        </div>

        <div className="grid gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
          {code && (
            <div className="flex justify-between gap-3">
              <span className="text-neutral-400">Mã đơn</span>
              <b>{code}</b>
            </div>
          )}
          {hasAmount && (
            <div className="flex justify-between gap-3">
              <span className="text-neutral-400">Số tiền</span>
              <b className="text-red-400">{fm(amount)}</b>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <span className="text-neutral-400">Trạng thái</span>
            <b className="text-green-400">Đã xác nhận</b>
          </div>
        </div>

        <p className="text-xs italic text-neutral-400">
          Đây là trang minh họa của đồ án, không có giao dịch tiền thật. Quay lại máy tính và bấm
          "Xác nhận thanh toán thành công" để nhận vé.
        </p>
      </div>
    </section>
  );
};

export default PayDemoPage;
