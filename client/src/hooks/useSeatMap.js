import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSeatMap } from "../services/bookingService";
import { getSocket } from "../services/socket";

const applyUpdate = (seats, { seatIds, status }) => {
    const ids = new Set(seatIds);
    return seats.map((s) => (ids.has(String(s.seat_id)) ? { ...s, status, is_mine: false } : s));
};

export default function useSeatMap(showtimeId) {
    const [seats, setSeats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const requestRef = useRef(0);  // chỉ lần tải mới nhất được ghi vào state
    const pendingRef = useRef(null); // sự kiện socket đến trong lúc đang tải, phát lại sau khi tải xong

    const reload = useCallback(async () => {
        const id = ++requestRef.current;
        pendingRef.current = [];
        try {
            const data = await fetchSeatMap(showtimeId);
            if (id !== requestRef.current) return;
            setSeats(pendingRef.current.reduce(applyUpdate, data.seats));
            setError("");
        } catch (e) {
            if (id !== requestRef.current) return;
            setError(e.message || "Không tải được sơ đồ ghế");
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
            setSeats((prev) => applyUpdate(prev, evt));
        };

        setLoading(true);
        setSeats([]);
        setError("");
        join();
        reload(); // tải sơ đồ sau khi đã vào phòng
        socket.on("connect", join);        // vào lại phòng sau khi nối lại
        socket.io.on("reconnect", reload); // bù lại event bị lỡ lúc mất kết nối
        socket.on("seats:updated", onUpdate);

        return () => {
            requestRef.current += 1; // hủy kết quả của lần tải đang bay
            pendingRef.current = null;
            socket.emit("showtime:leave", room);
            socket.off("connect", join);
            socket.io.off("reconnect", reload);
            socket.off("seats:updated", onUpdate);
        };
    }, [showtimeId, reload]);

    return { seats, loading, error, reload };
}