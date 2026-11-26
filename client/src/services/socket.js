import { io } from "socket.io-client";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? new URL(apiUrl, window.location.origin).origin;

let socket;
export const getSocket = () => {
    if (!socket) socket = io(SOCKET_URL, { transports: ["websocket"] });
    return socket;
};