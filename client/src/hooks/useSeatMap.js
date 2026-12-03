import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSeatMap } from "../services/bookingService";
import { getSocket } from "../services/socket";

// owned: Set id ghế mình đang chọn. Sự kiện LOCKED của chính mình không được làm mất is_mine
const applyUpdate = (seats, { seatIds, status }, owned) => {
    const ids = new Set(seatIds);
    return seats.map((s) => {
        const id = String(s.seat_id);
        if (!ids.has(id)) return s;
        const mine = status === "LOCKED" && (owned?.has(id) || s.is_mine);
        return { ...s, status, is_mine: Boolean(mine) };
    });
};

// onCancelled: gọi khi rạp hủy suất chiếu đang xem
export default function useSeatMap(showtimeId, ownedRef, onCancelled) {
    const [prevShowtimeId, setPrevShowtimeId] = useState(showtimeId);
    const [seats, setSeats] = useState([]);
    const [myHold, setMyHold] = useState(null); // { booking_id, hold_expires_at } | null
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const requestRef = useRef(0);    // chỉ lần tải mới nhất được ghi vào state
    const pendingRef = useRef(null); // sự kiện socket đến lúc đang tải, phát lại sau khi tải xong
    const onCancelledRef = useRef(onCancelled);
    const latestOwnedRef = useRef(ownedRef);

    // 1. Cập nhật các ref bên ngoài giai đoạn render
    useEffect(() => {
        onCancelledRef.current = onCancelled;
        latestOwnedRef.current = ownedRef;
    });

    // 2. Reset state ngay khi showtimeId thay đổi thay vì gọi setState trong useEffect
    if (showtimeId !== prevShowtimeId) {
        setPrevShowtimeId(showtimeId);
        setLoading(true);
        setSeats([]);
        setMyHold(null);
        setError("");
    }

    // Trả về { seats, myHold } khi thành công, null khi lỗi hoặc đã bị lần tải khác thay thế
    const reload = useCallback(async () => {
        const id = ++requestRef.current;
        pendingRef.current = [];
        try {
            const data = await fetchSeatMap(showtimeId);
            if (id !== requestRef.current) return null;
            const merged = pendingRef.current.reduce(
                (acc, evt) => applyUpdate(acc, evt, latestOwnedRef.current?.current),
                data.seats
            );
            const hold = data.my_hold ?? null;
            setSeats(merged);
            setMyHold(hold);
            setError("");
            return { seats: merged, myHold: hold };
        } catch (e) {
            if (id !== requestRef.current) return null;
            setError(e.message || "Không tải được sơ đồ ghế");
            return null;
        } finally {
            if (id === requestRef.current) {
                pendingRef.current = null;
                setLoading(false);
            }
        }
    }, [showtimeId]);

    useEffect(() => {
        const socket = getSocket();
        const room = String(showtimeId);
        const join = () => socket.emit("showtime:join", room);

        const onUpdate = (evt) => {
            if (evt.showtimeId !== room) return;
            pendingRef.current?.push(evt);
            setSeats((prev) => applyUpdate(prev, evt, latestOwnedRef.current?.current));
        };

        const onShowtimeCancelled = (evt) => {
            if (evt.showtimeId === room) onCancelledRef.current?.();
        };

        join();
        reload(); // tải sơ đồ sau khi đã vào phòng
        socket.on("connect", join);        // vào lại phòng sau khi nối lại
        socket.io.on("reconnect", reload); // bù lại event bị lỡ lúc mất kết nối
        socket.on("seats:updated", onUpdate);
        socket.on("showtime:cancelled", onShowtimeCancelled);

        return () => {
            requestRef.current += 1; // hủy kết quả của lần tải đang bay
            pendingRef.current = null;
            socket.emit("showtime:leave", room);
            socket.off("connect", join);
            socket.io.off("reconnect", reload);
            socket.off("seats:updated", onUpdate);
            socket.off("showtime:cancelled", onShowtimeCancelled);
        };
    }, [showtimeId, reload]);

    return { seats, myHold, loading, error, reload };
}