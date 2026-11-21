import bookingRoute from "./booking.route.js";

const routes = (app) => {
    app.use("/api/bookings", bookingRoute);
};

export default routes;