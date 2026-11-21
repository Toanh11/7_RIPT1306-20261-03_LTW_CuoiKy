import { Router } from "express";
import { createCombo, deleteCombo, listCombos, updateCombo } from "../controllers/combo.controller.js";
import { optionalAuth, requireRole, verifyToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", optionalAuth, listCombos);
router.post("/", verifyToken, requireRole("admin"), createCombo);
router.put("/:id", verifyToken, requireRole("admin"), updateCombo);
router.delete("/:id", verifyToken, requireRole("admin"), deleteCombo);

export default router;
