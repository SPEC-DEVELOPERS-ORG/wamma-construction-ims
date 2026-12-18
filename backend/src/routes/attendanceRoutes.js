import { Router } from "express";
import {
  getAllAttendance,
  getAttendanceById,
  createAttendanceHandler,
  updateAttendanceHandler,
  deleteAttendanceHandler,
} from "../controllers/attendanceController.js";
import {
  protect,
  requirePermission,
  requireRole,
} from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
import { ROLES } from "../constants/roles.js";
import { validateIdParam } from "../utils/validation.js";

const router = Router({ mergeParams: true });

router.use(protect);

router.get("/", requirePermission("attendance:read"), getAllAttendance);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("attendance:read"),
  getAttendanceById,
);
router.post(
  "/",
  requirePermission("attendance:submit"),
  requireBody(),
  createAttendanceHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requirePermission("attendance:submit"),
  requireBody({ nonEmpty: true }),
  updateAttendanceHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requirePermission("attendance:submit"),
  requireBody({ nonEmpty: true }),
  updateAttendanceHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  deleteAttendanceHandler,
);

export default router;
