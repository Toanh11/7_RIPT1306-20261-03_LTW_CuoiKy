import api, { cleanParams } from "./api";

export const roomService = {
  // GET /api/rooms?page=&limit=  → { rooms, total, totalPages, pagination }
  getRooms: async (params = {}, config = {}) => {
    const { data } = await api.get("/rooms", { params: cleanParams(params), ...config });
    return data;
  },
};
