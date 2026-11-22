import ShowtimeSeatService from "../services/showtimeSeat.service.js";

const getSeatMap = async (req, res, next) => {
    try {
        const data = await ShowtimeSeatService.getSeatMap({
            showtimeId: req.params.showtimeId,
            userId: req.user?._id,
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

export default { getSeatMap };