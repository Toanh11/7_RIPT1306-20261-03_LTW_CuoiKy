import ShowtimeService from "../services/showtime.service.js";
import ShowtimeSeatService from "../services/showtimeSeat.service.js";
import { updateShowtime as updateShowtimeService, ShowtimeEditError } from "../services/showtimeEdit.service.js";

const listShowtimes = async (req, res) => {
  const { movieId, roomId, date, includePast } = req.validated?.query ?? req.query;
  const isAdmin = req.user?.role === "admin";
  const showtimes = await showtimeService.listShowtimes({
    movieId,
    roomId,
    date,
    includePast: isAdmin && includePast === true,   // khách và thành viên có gửi ?includePast=true vẫn chỉ thấy suất sắp chiếu
  });
  return res.status(200).json({ showtimes });
};

const getShowtime = async (req, res, next) => {
  try {
    const showtime = await ShowtimeService.getShowtime(req.params.id);
    return res.status(200).json({ showtime });
  } catch (error) {
    next(error);
  }
};

const getSeatMap = async (req, res, next) => {
  try {
    const data = await ShowtimeSeatService.getSeatMap({
      showtimeId: req.params.id,
      userId: req.user?._id,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const createShowtime = async (req, res, next) => {
  try {
    const showtime = await ShowtimeService.createShowtime(req.body);
    return res.status(201).json({ message: "Tạo suất chiếu thành công", showtime });
  } catch (error) {
    if (error.conflict !== undefined) {
      return res.status(409).json({
        message: error.message,
        conflict: error.conflict,
      });
    }
    next(error);
  }
};

const updateShowtime = async (req, res) => {
  try {
    const showtime = await updateShowtimeService(req.params.id, req.body);
    return res.status(200).json({ message: "Cập nhật suất chiếu thành công", showtime });
  } catch (err) {
    if (err instanceof ShowtimeEditError) return res.status(err.status).json({ message: err.message, ...err.extra });
    throw err;
  }
};

const cancelShowtime = async (req, res, next) => {
  try {
    const showtime = await ShowtimeService.cancelShowtime(req.params.id);
    return res.status(200).json({ message: "Đã hủy suất chiếu", showtime });
  } catch (error) {
    next(error);
  }
};

export {
  cancelShowtime,
  createShowtime,
  getSeatMap,
  getShowtime,
  listShowtimes,
  updateShowtime,
};