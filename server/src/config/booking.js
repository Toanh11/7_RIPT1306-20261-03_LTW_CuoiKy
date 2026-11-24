export const SEAT_HOLD_DURATION_MS = 5 * 60 * 1000; // giữ ghế 5 phút
export const HOLD_GRACE_MS = 10 * 1000;             // độ trễ an toàn cho job dọn dẹp
export const MAX_SEATS_PER_BOOKING = 8;
export const MAX_PENDING_BOOKINGS = 2;
const configuredCancellationCutoff = process.env.BOOKING_CANCELLATION_CUTOFF_HOURS;
export const BOOKING_CANCELLATION_CUTOFF_HOURS = configuredCancellationCutoff
    && Number.isFinite(Number(configuredCancellationCutoff))
    && Number(configuredCancellationCutoff) > 0
    ? Number(configuredCancellationCutoff)
    : 2;