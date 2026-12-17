import { Router } from "express";
import {
  getAllDepartments,
  getDepartmentById,
  createDepartmentHandler,
  updateDepartmentHandler,
  deleteDepartmentHandler,
} from "../controllers/departmentController.js";
import {
  protect,
  requirePermission,
  requireRole,
} from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
import { ROLES } from "../constants/roles.js";
import { validateIdParam } from "../utils/validation.js";

const router = Router();

router.use(protect);

router.get("/", requirePermission("departments:read"), getAllDepartments);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("departments:read"),
  getDepartmentById,
);
router.post(
  "/",
  requireRole(ROLES.ADMINISTRATOR),
  requireBody(),
  createDepartmentHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  requireBody({ nonEmpty: true }),
  updateDepartmentHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  requireBody({ nonEmpty: true }),
  updateDepartmentHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  deleteDepartmentHandler,
);

export default router;
