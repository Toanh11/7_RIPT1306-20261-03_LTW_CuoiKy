import { Router } from "express";
import {
  createMovie,
  deleteMovie,
  getMovie,
  listGenres,
  listMovies,
  updateMovie,
} from "../controllers/movie.controller.js";
import { optionalAuth, requireRole, verifyToken } from "../middlewares/auth.js";

const router = Router();

router.get("/", optionalAuth, listMovies);
router.get("/genres", listGenres); // phải đứng trước "/:id"
router.get("/:id", optionalAuth, getMovie);
router.post("/", verifyToken, requireRole("admin"), createMovie);
router.put("/:id", verifyToken, requireRole("admin"), updateMovie);
router.delete("/:id", verifyToken, requireRole("admin"), deleteMovie);

export default router;