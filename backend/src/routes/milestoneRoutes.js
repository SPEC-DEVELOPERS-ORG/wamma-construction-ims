import { Router } from "express";
import {
  getAllMilestones,
  getMilestoneById,
  createMilestoneHandler,
  updateMilestoneHandler,
  deleteMilestoneHandler,
} from "../controllers/milestoneController.js";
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

router.get("/", requirePermission("milestones:read"), getAllMilestones);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("milestones:read"),
  getMilestoneById,
);
router.post(
  "/",
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody(),
  createMilestoneHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody({ nonEmpty: true }),
  updateMilestoneHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody({ nonEmpty: true }),
  updateMilestoneHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  deleteMilestoneHandler,
);

export default router;
