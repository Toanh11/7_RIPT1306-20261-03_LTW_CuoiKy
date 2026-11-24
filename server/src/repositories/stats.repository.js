import Booking from "../models/booking.model.js";
import Showtime from "../models/showtime.model.js";
import Movie from "../models/movie.model.js";
import ShowtimeSeat from "../models/showtimeSeat.model.js";

const TZ = "Asia/Ho_Chi_Minh";
const CONFIRMED = "CONFIRMED";
const SEAT_BOOKED = "BOOKED"; // mỗi ghế BOOKED của một đơn = một vé

// Gom doanh thu của các đơn CONFIRMED có createdAt trong [start, end)
export const revenueFacets = async (start, end) => {
  const [result] = await Booking.aggregate([
    { $match: { status: CONFIRMED, createdAt: { $gte: start, $lt: end } } },
    // đơn -> suất chiếu -> phim
    { $lookup: { from: Showtime.collection.name, localField: "showtime_id", foreignField: "_id", as: "showtime" } },
    { $unwind: "$showtime" },
    { $lookup: { from: Movie.collection.name, localField: "showtime.movieId", foreignField: "_id", as: "movie" } },
    { $unwind: "$movie" },
    // đếm vé của đơn = số ghế BOOKED gắn với đơn
    {
      $lookup: {
        from: ShowtimeSeat.collection.name,
        let: { bookingId: "$_id" },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ["$booking_id", "$$bookingId"] }, { $eq: ["$status", SEAT_BOOKED] }] } } },
          { $count: "n" },
        ],
        as: "seatCount",
      },
    },
    { $addFields: { tickets: { $ifNull: [{ $arrayElemAt: ["$seatCount.n", 0] }, 0] } } },
    {
      $facet: {
        // theo phim
        byMovie: [
          {
            $group: {
              _id: "$movie._id",
              title: { $first: "$movie.title" },
              revenue: { $sum: "$total_amount" },
              ticketCount: { $sum: "$tickets" },
              bookingCount: { $sum: 1 },
            },
          },
          { $sort: { revenue: -1 } },
        ],
        // theo ngày đặt, quy về ngày giờ Việt Nam (đơn lúc 00:30 giờ VN tính vào đúng ngày đó)
        byDate: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
              revenue: { $sum: "$total_amount" },
              ticketCount: { $sum: "$tickets" },
              bookingCount: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        // tổng
        total: [{ $group: { _id: null, revenue: { $sum: "$total_amount" }, ticketCount: { $sum: "$tickets" }, bookingCount: { $sum: 1 } } }],
      },
    },
  ]);
  return result;
};