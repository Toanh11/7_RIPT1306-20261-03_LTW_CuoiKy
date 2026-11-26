import { useCallback, useEffect, useState } from "react";
import { fetchSeatMap } from "../services/bookingService";
import { getSocket } from "../services/socket";


export default function useSeatMap(showtimeId) {
    const [seats, setSeats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const reload = useCallback(async () => {
        try {
            const data = await fetchSeatMap(showtimeId);
            setSeats(data.seats);
            setError("");
        } 
        catch (e) {
            setError(e.message || "Không tải được sơ đồ ghế");
        } 
        finally {
            setLoading(false);
        }
    }, [showtimeId]);

    useEffect(() => {
        const socket = getSocket();
        const join = () => socket.emit("showtime:join", showtimeId);

        const onUpdate = ({ showtimeId: sid, seatIds, status }) => {
        if (sid !== String(showtimeId)) return;
            const ids = new Set(seatIds);
            setSeats((prev) =>
                prev.map((s) => (ids.has(String(s.seat_id)) ? { ...s, status, is_mine: false } : s))
            );
        };

        join();
        reload(); // tải sơ đồ sau khi đã vào phòng
        socket.on("connect", join);        // vào lại phòng sau khi nối lại
        socket.io.on("reconnect", reload); // bù lại event bị lỡ lúc mất kết nối
        socket.on("seats:updated", onUpdate);

        return () => {
            socket.emit("showtime:leave", showtimeId);
            socket.off("connect", join);
            socket.io.off("reconnect", reload);
            socket.off("seats:updated", onUpdate);
        };
    }, [showtimeId, reload]);

    return { seats, loading, error, reload };
}