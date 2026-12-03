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

export default function useSeatMap(showtimeId, ownedRef, onLoaded) {
    const [mapState, setMapState] = useState(() => ({
        showtimeId,
        seats: [],
        myHold: null,
        loading: true,
        error: "",
    }));
    const currentMap = mapState.showtimeId === showtimeId
        ? mapState
        : { showtimeId, seats: [], myHold: null, loading: true, error: "" };

    const requestRef = useRef(0);    // chỉ lần tải mới nhất được ghi vào state
    const pendingRef = useRef(null); // sự kiện socket đến lúc đang tải, phát lại sau khi tải xong
    // Trả về { seats, myHold } khi thành công, null khi lỗi hoặc đã bị lần tải khác thay thế
    const reload = useCallback(async () => {
        const id = ++requestRef.current;
        pendingRef.current = [];
        try {
            const data = await fetchSeatMap(showtimeId);
            if (id !== requestRef.current) return null;
            const merged = pendingRef.current.reduce(
                (acc, evt) => applyUpdate(acc, evt, ownedRef?.current),
                data.seats
            );
            const hold = data.my_hold ?? null;
            setMapState({
                showtimeId,
                seats: merged,
                myHold: hold,
                loading: false,
                error: "",
            });
            onLoaded?.({ seats: merged, myHold: hold });
            return { seats: merged, myHold: hold };
        } catch (e) {
            if (id !== requestRef.current) return null;
            setMapState({
                showtimeId,
                seats: [],
                myHold: null,
                loading: false,
                error: e.message || "Không tải được sơ đồ ghế",
            });
            return null;
        } finally {
            if (id === requestRef.current) {
                pendingRef.current = null;
            }
        }
    }, [showtimeId, ownedRef, onLoaded]);

    useEffect(() => {
        const socket = getSocket();
        const room = String(showtimeId);
        const join = () => socket.emit("showtime:join", room);

        const onUpdate = (evt) => {
            if (evt.showtimeId !== room) return;
            pendingRef.current?.push(evt);
            setMapState((previous) => {
                const base = previous.showtimeId === showtimeId
                    ? previous
                    : { showtimeId, seats: [], myHold: null, loading: true, error: "" };
                return {
                    ...base,
                    seats: applyUpdate(base.seats, evt, ownedRef?.current),
                };
            });
        };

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
    }, [showtimeId, reload, ownedRef]);

    return {
        seats: currentMap.seats,
        myHold: currentMap.myHold,
        loading: currentMap.loading,
        error: currentMap.error,
        reload,
    };
}