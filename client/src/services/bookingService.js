import api from "./api";

export const fetchSeatMap = (showtimeId) =>
    api.get(`/showtimes/${showtimeId}/seats`).then((r) => r.data.data);

export const fetchShowtime = (showtimeId) =>
    api.get(`/showtimes/${showtimeId}`).then((r) => r.data.showtime);

// trả về { data: booking, hold_expires_at, message }
export const holdSeats = (showtimeId, seatIds) =>
    api.post("/bookings/hold", { showtimeId, seatIds }).then((r) => r.data);

export const cancelBooking = (bookingId) => api.post(`/bookings/${bookingId}/cancel`);