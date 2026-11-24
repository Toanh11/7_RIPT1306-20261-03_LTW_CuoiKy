import authRoute from "./auth.routes.js";
import bookingRoute from "./booking.route.js";
import comboRoute from "./combo.routes.js";
import couponRoute from "./voucher.routes.js";
import movieRoute from "./movie.routes.js";
import roomRoute from "./room.routes.js";
import showtimeRoute from "./showtime.routes.js";
import ticketRoute from "./ticket.route.js";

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
};
export default routes;