import { Router } from "express";
import {
  getAllEmployees,
  getEmployeeById,
  getEmployeeAssignments,
  createEmployeeHandler,
  updateEmployeeHandler,
  deleteEmployeeHandler,
} from "../controllers/employeeController.js";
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

router.get("/", requirePermission("employees:read"), getAllEmployees);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("employees:read"),
  getEmployeeById,
);
router.get(
  "/:id/projects",
  validateIdParam("id"),
  requirePermission("assignments:read"),
  getEmployeeAssignments,
);
router.post(
  "/",
  requireRole(ROLES.ADMINISTRATOR),
  requireBody(),
  createEmployeeHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  requireBody({ nonEmpty: true }),
  updateEmployeeHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  requireBody({ nonEmpty: true }),
  updateEmployeeHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  deleteEmployeeHandler,
);

export default router;
