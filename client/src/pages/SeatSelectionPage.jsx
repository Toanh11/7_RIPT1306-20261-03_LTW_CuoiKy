import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import SeatMap from "../components/SeatMap";
import useNotify from "../hooks/useNotify";
import useSeatMap from "../hooks/useSeatMap";
import { fetchShowtime, holdSeats } from "../services/bookingService";
import { clearSeats, MAX_SEATS, removeSeats, toggleSeat } from "../store/bookingSlice";
import { ArrowLeft, ArrowRight } from "lucide-react";

const HOLD_MINUTES = 5; // khớp SEAT_HOLD_DURATION_MS ở backend
const fm = (n) => n.toLocaleString("vi-VN") + "₫";
const timeFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

const SeatSelectionPage = () => {
    const { showtimeId } = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const notify = useNotify();

    const selected = useSelector((s) => s.booking.selectedSeats);
    const { seats, loading, error, reload } = useSeatMap(showtimeId);
    const [showtime, setShowtime] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const selectedRef = useRef(selected);
    selectedRef.current = selected;
    const submittingRef = useRef(false); // bỏ qua event realtime do chính mình giữ ghế

    // Vào trang thì bắt đầu sạch, rời trang thì bỏ chọn
    useEffect(() => {
        dispatch(clearSeats());
        let active = true;
        fetchShowtime(showtimeId).then((s) => active && setShowtime(s)).catch(() => {});
        return () => {
            active = false;
            dispatch(clearSeats());
        };
    }, [showtimeId, dispatch]);

    // Ghế đang chọn mà bị người khác lấy (realtime hoặc sau khi nối lại): tự bỏ chọn và báo.
    // Ghế do chính mình đang giữ (is_mine) vẫn hợp lệ.
    useEffect(() => {
        if (!seats.length || submittingRef.current) return;
        const byId = new Map(seats.map((s) => [String(s.seat_id), s]));
        const lost = selectedRef.current.filter((s) => {
            const seat = byId.get(s.seatId);
            return !seat || (seat.status !== "AVAILABLE" && !seat.is_mine);
        });
        if (!lost.length) return;
        dispatch(removeSeats(lost.map((s) => s.seatId)));
        notify.error(`Ghế ${lost.map((s) => s.seatNumber).join(", ")} vừa có người khác đặt, đã bỏ chọn`);
    }, [seats, dispatch, notify]);

    const selectedIds = useMemo(() => new Set(selected.map((s) => s.seatId)), [selected]);
    const total = useMemo(() => selected.reduce((sum, s) => sum + s.price, 0), [selected]);

    const onToggle = useCallback(
        (seat) => {
            if (seat.status !== "AVAILABLE" && !seat.is_mine) return;
            const id = String(seat.seat_id);
            const cur = selectedRef.current;
            if (!cur.some((s) => s.seatId === id) && cur.length >= MAX_SEATS) {
                notify.error(`Chỉ được chọn tối đa ${MAX_SEATS} ghế mỗi đơn`);
                return;
            }
            dispatch(toggleSeat({ seatId: id, seatNumber: seat.seat_number, price: seat.price }));
        },
        [dispatch, notify]
    );

    const handleContinue = async () => {
        if (!selected.length || submittingRef.current) return;
        submittingRef.current = true;
        setSubmitting(true);
        try {
            const res = await holdSeats(showtimeId, selected.map((s) => s.seatId));
            navigate(`/booking/${res.data._id}/combos`);
        } catch (e) {
            // e là ApiError: e.status, e.message, e.data (xem services/api.js)
            if (e.status === 409 && e.data?.conflictSeats?.length) {
                dispatch(removeSeats(e.data.conflictSeats.map((s) => String(s.seatId))));
            }
            notify.error(e.message); // 409: "Ghế A1, A2 đã có người đặt, vui lòng chọn ghế khác"
            submittingRef.current = false;
            setSubmitting(false);
            reload();
        }
    };

    if (loading) return <p className="page-container py-20 text-center text-neutral-400">Đang tải sơ đồ ghế…</p>;

    // Chỉ thay cả trang bằng lỗi khi chưa có sơ đồ; lỗi tải lại thì giữ nguyên trang và lựa chọn
    if (error && !seats.length) {
        return (
            <div className="page-container py-20 text-center">
                <p className="text-red-400">{error}</p>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm transition hover:border-red-400"
                >
                    <ArrowLeft className="icon" size={16} /> Quay lại
                </button>
            </div>
        );
    }

    return (
        <section className="page-container section-block">
            {showtime && (
                <div className="mb-4">
                    <h1 className="text-2xl font-extrabold">{showtime.movieId?.title}</h1>
                    <p className="text-sm text-neutral-400">
                        {showtime.roomId?.name} · {timeFmt.format(new Date(showtime.startTime))}
                    </p>
                </div>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[1fr_350px]">
                <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold">Sơ đồ ghế ngồi</h2>
                            <p className="text-xs text-neutral-400">Chọn tối đa {MAX_SEATS} ghế trong một lần đặt</p>
                        </div>
                        <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                            Đã chọn: <b>{selected.length}</b> / {MAX_SEATS}
                        </span>
                    </div>
                    <SeatMap seats={seats} selectedIds={selectedIds} onToggle={onToggle} />
                </div>

                <aside className="sticky top-24 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur-xl">
                    <b>Chi tiết đặt vé</b>
                    <hr className="my-3 border-white/10" />

                    <div className="flex justify-between">
                        <span className="text-neutral-400">Ghế đã chọn ({selected.length})</span>
                        <b>{fm(total)}</b>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.length ? (
                            selected.map((s) => (
                                <span key={s.seatId} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold">
                                    {s.seatNumber}
                                </span>
                            ))
                        ) : (
                            <small className="italic text-neutral-400">Chưa chọn ghế nào</small>
                        )}
                    </div>
                    <hr className="my-3 border-white/10" />

                    <div className="flex items-center justify-between">
                        <b>Tổng thanh toán</b>
                        <span className="text-2xl font-extrabold text-red-400">{fm(total)}</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleContinue}
                        disabled={!selected.length || submitting}
                        className="mt-4 w-full rounded-xl bg-gradient-to-b from-red-500 to-red-700 py-2.5 font-semibold text-white shadow-lg shadow-red-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        {submitting ? "Đang giữ ghế…" : <>Tiếp tục chọn Bắp &amp; Nước <ArrowRight className="icon" size={16} /></>}
                    </button>
                    <p className="mt-2 text-center text-xs text-neutral-400">
                        Ghế được giữ {HOLD_MINUTES} phút kể từ khi bạn bấm tiếp tục
                    </p>
                </aside>
            </div>
        </section>
    );
};

export default SeatSelectionPage;