import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import ConfirmDialog from "../../components/ConfirmDialog";
import EmptyState from "../../components/EmptyState";
import Spinner from "../../components/Spinner";
import { useToast } from "../../components/Toast";
import { voucherService } from "../../services/voucherService";

const formatDate = (value) => value
  ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date(value))
  : "—";
const formatMoney = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);

const VoucherListPage = () => {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await voucherService.getVouchers();
      setVouchers(result.vouchers || []);
    } catch (requestError) {
      setError(requestError.message || "Không tải được mã giảm giá");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const deactivate = async () => {
    if (!target) return;
    setSaving(true);
    try {
      const result = await voucherService.deactivateVoucher(target._id);
      showToast(result.message || "Đã tắt mã giảm giá");
      setTarget(null);
      await load();
    } catch (requestError) {
      showToast(requestError.message || "Không thể tắt mã giảm giá", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">ƯU ĐÃI ANT Cinema</span><h1>Mã giảm giá</h1></div>
        <Link className="button button--primary" to="/admin/vouchers/new">＋ Tạo mã</Link>
      </div>
      {loading && <Spinner label="Đang tải mã giảm giá..." />}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {!loading && !error && !vouchers.length && <EmptyState title="Chưa có mã giảm giá" description="Tạo mã ưu đãi đầu tiên cho khách hàng." />}
      {!loading && vouchers.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Mã</th><th>Mức giảm</th><th>Hiệu lực</th><th>Lượt dùng</th><th>Trạng thái</th><th className="cell-actions">Thao tác</th></tr></thead>
            <tbody>{vouchers.map((voucher) => (
              <tr key={voucher._id}>
                <td><strong className="voucher-code">{voucher.code}</strong></td>
                <td>{voucher.discountType === "percent" ? `${voucher.discountValue}%${voucher.maxDiscountAmount ? ` · tối đa ${formatMoney(voucher.maxDiscountAmount)}₫` : ""}` : `${formatMoney(voucher.discountValue)}₫`}</td>
                <td>{formatDate(voucher.startDate)} – {formatDate(voucher.endDate)}</td>
                <td>{voucher.usedCount || 0} / {voucher.usageLimit}</td>
                <td><span className={`status-pill ${voucher.isActive ? "status-pill--valid" : "status-pill--cancelled"}`}>{voucher.isActive ? "Đang bật" : "Đã tắt"}</span></td>
                <td className="cell-actions">
                  <Link className="button button--small button--outline" to={`/admin/vouchers/${voucher._id}/edit`}>Sửa</Link>
                  {voucher.isActive && <Button className="button--small" variant="danger" onClick={() => setTarget(voucher)}>Tắt</Button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <ConfirmDialog open={Boolean(target)} title="Tắt mã giảm giá?" confirmLabel="Tắt mã" loading={saving} onCancel={() => !saving && setTarget(null)} onConfirm={deactivate}>
        <p>Mã <strong>{target?.code}</strong> sẽ không thể được sử dụng cho đơn hàng mới.</p>
      </ConfirmDialog>
    </section>
  );
};

export default VoucherListPage;
