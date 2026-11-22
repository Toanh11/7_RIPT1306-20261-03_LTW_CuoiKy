import bookingRoute from "./booking.route.js";
import authRoute from "./auth.routes.js"
import comboRoute from "./combo.routes.js"
import couponRoute from "./coupon.routes.js"
import movieRoute from "./movie.routes.js"
import roomRoute from "./room.routes.js"
import showtimeRoute from "./showtime.routes.js"
import showtimeSeatRoute from "./showtimeSeat.route.js";

const routes = (app)=>{
    app.use("/api/auths",authRoute);
    app.use("/api/combos",comboRoute);
    app.use("/api/coupons",couponRoute);
    app.use("/api/movies",movieRoute);
    app.use("/api/rooms",roomRoute);
    app.use("/api/showtimes",showtimeRoute);
    app.use("/api/bookings", bookingRoute);
    app.use("/api/showtimeseats",showtimeSeatRoute);
};
export default routes;

