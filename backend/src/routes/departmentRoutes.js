import { Router } from "express";
import {
  getAllDepartments,
  getDepartmentById,
  createDepartmentHandler,
  updateDepartmentHandler,
  deleteDepartmentHandler,
} from "../controllers/departmentController.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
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
  requirePermission("departments:manage"),
  requireBody(),
  createDepartmentHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requirePermission("departments:manage"),
  requireBody({ nonEmpty: true }),
  updateDepartmentHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requirePermission("departments:manage"),
  requireBody({ nonEmpty: true }),
  updateDepartmentHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requirePermission("departments:manage"),
  deleteDepartmentHandler,
);

export default router;
