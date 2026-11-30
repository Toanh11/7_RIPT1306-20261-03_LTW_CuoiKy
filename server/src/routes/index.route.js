import authRoute from "./auth.route.js";
import bookingRoute from "./booking.route.js";
import comboRoute from "./combo.route.js";
import couponRoute from "./voucher.route.js";
import movieRoute from "./movie.route.js";
import roomRoute from "./room.route.js";
import showtimeRoute from "./showtime.route.js";
import ticketRoute from "./ticket.route.js";
import statsRoute from "./stats.route.js"

const routes = (app) => {
    app.use("/api/auth", authRoute);
    app.use("/api/bookings", bookingRoute);
    app.use("/api/combos", comboRoute);
    app.use("/api/coupons", couponRoute);
    app.use("/api/vouchers", couponRoute);
    app.use("/api/movies", movieRoute);
    app.use("/api/rooms", roomRoute);
    app.use("/api/showtimes", showtimeRoute);
    app.use("/api/tickets", ticketRoute);
    app.use("/api/stats", statsRoute);
};
export default routes;