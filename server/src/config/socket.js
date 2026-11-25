import { Server } from "socket.io";

let io = null;

export const initSocket = (httpServer, allowedOrigins) => {
    io = new Server(httpServer, { cors: { origin: allowedOrigins } });
    io.on("connection", (socket) => {
        socket.on("showtime:join", (id) => {
            if (typeof id === "string" && id.length <= 64) socket.join(`showtime:${id}`);
        });
        socket.on("showtime:leave", (id) => {
            if (typeof id === "string") socket.leave(`showtime:${id}`);
        });
    });
    return io;
};

// Ngắt socket trước server.close(), nếu không kết nối websocket giữ server không đóng được
export const closeSocket = () => io?.disconnectSockets(true);

export const emitSeats = (showtimeId, seatIds, status) => {
    io?.to(`showtime:${showtimeId}`).emit("seats:updated", {
        showtimeId: String(showtimeId),
        seatIds: seatIds.map(String),
        status, // LOCKED | BOOKED | AVAILABLE
    });
};

// refs: [{ showtimeId, seatId }], gom theo suất chiếu rồi emit
export const emitSeatRefs = (refs, status) => {
    const groups = new Map();
    for (const { showtimeId, seatId } of refs) {
        const key = String(showtimeId);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(seatId);
    }
    for (const [showtimeId, seatIds] of groups) emitSeats(showtimeId, seatIds, status);
};