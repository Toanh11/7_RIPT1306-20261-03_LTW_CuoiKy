import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ComboStep from "../components/booking/ComboStep";
import ConfirmStep from "../components/booking/ConfirmStep";
import OrderSummary from "../components/booking/OrderSummary";
import StepIndicator from "../components/booking/StepIndicator";
import { validateRecipient } from "../components/booking/recipient";
import useCountdown from "../hooks/useCountdown";
import useNotify from "../hooks/useNotify";
import {
    applyVoucher,
    cancelBooking,
    confirmBooking,
    fetchAvailableVouchers,
    fetchBooking,
    fetchBookingSeats,
    fetchCombos,
    removeVoucher,
    saveCombos,
} from "../services/bookingService";
import { ArrowRight } from "lucide-react";

const MAX_QTY = 20; // khớp backend
const FIELD_MAP = { customerName: "name", customerContact: "contact" };

const BookingPage = () => {
    const { bookingId } = useParams();
    const navigate = useNavigate();
    const notify = useNotify();
    const notifyRef = useRef(notify);
    notifyRef.current = notify;
    const doneRef = useRef(false); // đã rời trang (xác nhận / hủy / hết giờ) thì bỏ qua đồng hồ

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [step, setStep] = useState(2); // 1 = chọn ghế (trang khác), 2 = combo, 3 = xác nhận
    const [booking, setBooking] = useState(null);
    const [holdExpiresAt, setHoldExpiresAt] = useState(null);
    const [seats, setSeats] = useState([]);
    const [combos, setCombos] = useState([]);
    const [vouchers, setVouchers] = useState([]);
    const [qty, setQty] = useState({});
    const [recipient, setRecipient] = useState({ name: "", contact: "" });
    const [errors, setErrors] = useState({});

    // Rời trang: dừng đồng hồ, tùy chọn nhả ghế (cancel là idempotent), rồi chuyển hướng
    const leave = useCallback(
        (path, { message, release = false } = {}) => {
            if (doneRef.current) return;
            doneRef.current = true;
            if (message) notifyRef.current.error(message);
            if (release) cancelBooking(bookingId).catch(() => {});
            navigate(path, { replace: true });
        },
        [bookingId, navigate]
    );

    // Tải đơn trước, rồi mới tải phần còn lại (đơn đã hủy thì /seats trả 404)
    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const head = await fetchBooking(bookingId);
                if (!active) return;
                const bk = head.data;

                if (bk.status === "CONFIRMED") return leave("/my-tickets");
                const alive =
                    bk.status === "PENDING" &&
                    head.hold_expires_at &&
                    new Date(head.hold_expires_at) > Date.now();
                if (!alive) {
                    return leave(`/showtimes/${bk.showtimeId}/seats`, {
                        message: "Đơn đặt vé đã hết hạn giữ ghế, vui lòng chọn lại",
                        release: bk.status === "PENDING",
                    });
                }

                const [seatData, comboList, voucherList] = await Promise.all([
                    fetchBookingSeats(bookingId),
                    fetchCombos(),
                    fetchAvailableVouchers().catch(() => []),
                ]);
                if (!active) return;

                const sellable = new Set(comboList.map((c) => c._id));
                setBooking(bk);
                setHoldExpiresAt(head.hold_expires_at);
                setSeats(seatData.seats);
                setCombos(comboList);
                setVouchers(voucherList);
                setQty(
                    Object.fromEntries(
                        bk.combos
                            .filter((c) => sellable.has(String(c.comboId)))
                            .map((c) => [String(c.comboId), c.quantity])
                    )
                );
            } catch (e) {
                if (!active) return;
                notifyRef.current.error(e.message);
                navigate("/", { replace: true });
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [bookingId, leave, navigate]);

    // Đồng hồ giữ ghế: mốc do server trả về (createdAt + thời gian giữ)
    const deadline = holdExpiresAt ? new Date(holdExpiresAt).getTime() : null;
    const left = useCountdown(deadline, () =>
        leave(`/showtimes/${booking.showtimeId}/seats`, {
            message: "Hết thời gian giữ ghế, ghế đã được nhả",
            release: true,
        })
    );

    // Lỗi 404/409: tải lại đơn, nếu đã hết hạn/đã hủy thì quay về chọn ghế
    const fail = async (e) => {
        notify.error(e.message);
        if (e.status !== 404 && e.status !== 409) return;
        try {
            const head = await fetchBooking(bookingId);
            const bk = head.data;
            if (bk.status === "CONFIRMED") return leave("/my-tickets");
            if (bk.status !== "PENDING" || new Date(head.hold_expires_at) <= Date.now()) {
                leave(`/showtimes/${bk.showtimeId}/seats`, { release: bk.status === "PENDING" });
            }
        } catch {
            /* giữ nguyên trang */
        }
    };

    const run = async (fn) => {
        setBusy(true);
        try {
            return await fn();
        } catch (e) {
            await fail(e);
            return false;
        } finally {
            setBusy(false);
        }
    };

    const onChangeQty = (id, delta) =>
        setQty((q) => {
            const next = Math.min(MAX_QTY, Math.max(0, (q[id] || 0) + delta));
            const copy = { ...q };
            if (next === 0) delete copy[id];
            else copy[id] = next;
            return copy;
        });

    const goConfirm = () =>
        run(async () => {
            const items = Object.entries(qty).map(([comboId, quantity]) => ({ comboId, quantity }));
            const res = await saveCombos(bookingId, items);
            if (booking.voucherCode && !res.data.voucherCode) {
                notify.error("Voucher không còn đủ điều kiện nên đã được gỡ");
            }
            setBooking(res.data);
            setStep(3);
        });

    const onApply = (code) =>
        run(async () => {
            if (!code) return false;
            const res = await applyVoucher(bookingId, code);
            setBooking(res.data);
            notify.success("Áp voucher thành công");
            return true;
        });

    const onRemove = () =>
        run(async () => {
            const res = await removeVoucher(bookingId);
            setBooking(res.data);
        });

    const onRecipientChange = (field, value) => {
        setRecipient((r) => ({ ...r, [field]: value }));
        setErrors((e) => ({ ...e, [field]: undefined }));
    };

    const submit = async () => {
        const errs = validateRecipient(recipient);
        setErrors(errs);
        if (Object.keys(errs).length) return;

        setBusy(true);
        try {
            // Backend dùng customerName / customerContact
            await confirmBooking(bookingId, {
                customerName: recipient.name,
                customerContact: recipient.contact,
            });
            doneRef.current = true;
            notify.success("Đặt vé thành công");
            navigate("/my-tickets", { replace: true });
        } catch (e) {
            if (e.status === 400 && e.errors?.length) {
                setErrors(
                    Object.fromEntries(e.errors.map(({ field, message }) => [FIELD_MAP[field] ?? field, message]))
                );
                notify.error(e.message);
            } else {
                await fail(e);
            }
            setBusy(false);
        }
    };

    const changeSeats = () =>
        run(async () => {
            await cancelBooking(bookingId); // nhả ghế trước để sơ đồ ghế tải lại đúng
            doneRef.current = true;
            navigate(`/showtimes/${booking.showtimeId}/seats`, { replace: true });
        });

    const cancel = () => {
        if (!window.confirm("Hủy đơn và nhả ghế đã giữ?")) return;
        return run(async () => {
            await cancelBooking(bookingId);
            doneRef.current = true;
            navigate("/", { replace: true });
        });
    };

    // Số liệu hiển thị: bước 3 theo server, bước 2 tính tạm theo lựa chọn hiện tại
    const view = useMemo(() => {
        if (!booking) return null;
        if (step === 3) {
            return {
                comboAmount: booking.comboAmount,
                lines: booking.combos.map((c) => ({
                    key: String(c.comboId),
                    quantity: c.quantity,
                    name: c.name,
                    amount: c.price * c.quantity,
                })),
                voucherCode: booking.voucherCode,
                discount: booking.discountAmount,
                total: booking.totalAmount,
            };
        }
        const lines = combos
            .filter((c) => qty[c._id])
            .map((c) => ({ key: c._id, quantity: qty[c._id], name: c.name, amount: c.price * qty[c._id] }));
        const comboAmount = lines.reduce((sum, l) => sum + l.amount, 0);
        // Voucher chỉ được tính lại ở server khi lưu combo, nên chỉ hiện giảm giá khi combo chưa đổi
        const unchanged = comboAmount === booking.comboAmount;
        const discount = unchanged ? booking.discountAmount : 0;
        return {
            comboAmount,
            lines,
            voucherCode: unchanged ? booking.voucherCode : null,
            discount,
            total: Math.max(0, booking.ticketAmount + comboAmount - discount),
        };
    }, [booking, combos, qty, step]);

    if (loading || !booking || !view) {
        return <p className="page-container py-20 text-center text-neutral-400">Đang tải đơn đặt vé…</p>;
    }

    return (
        <section className="page-container section-block">
            <div className="mb-5">
                <StepIndicator current={step} />
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
                {step === 2 ? (
                    <ComboStep
                        combos={combos}
                        qty={qty}
                        onChange={onChangeQty}
                        onChangeSeats={changeSeats}
                        busy={busy}
                    />
                ) : (
                    <ConfirmStep
                        booking={booking}
                        subtotal={booking.ticketAmount + booking.comboAmount}
                        vouchers={vouchers}
                        busy={busy}
                        onApply={onApply}
                        onRemove={onRemove}
                        onBack={() => setStep(2)}
                        recipient={recipient}
                        errors={errors}
                        onRecipientChange={onRecipientChange}
                    />
                )}

                <OrderSummary
                    seats={seats}
                    ticketAmount={booking.ticketAmount}
                    view={view}
                    left={left}
                    actionLabel={step === 2 ? <>Tiếp tục xác nhận <ArrowRight className="icon" size={16} /></> : "Xác nhận đặt vé"}
                    onAction={step === 2 ? goConfirm : submit}
                    busy={busy}
                    onCancel={cancel}
                />
            </div>
        </section>
    );
};

export default BookingPage;