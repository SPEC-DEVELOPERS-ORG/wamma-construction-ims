import { Router } from "express";
import {
  getAllTasks,
  getTaskById,
  createTaskHandler,
  updateTaskHandler,
  deleteTaskHandler,
} from "../controllers/taskController.js";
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

router.get("/", requirePermission("tasks:read"), getAllTasks);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("tasks:read"),
  getTaskById,
);
router.post(
  "/",
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody(),
  createTaskHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requirePermission("tasks:update_status"),
  requireBody({ nonEmpty: true }),
  updateTaskHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requirePermission("tasks:update_status"),
  requireBody({ nonEmpty: true }),
  updateTaskHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  deleteTaskHandler,
);

export default router;
