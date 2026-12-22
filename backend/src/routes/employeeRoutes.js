import { Router } from "express";
import {
  getAllEmployees,
  getEmployeeById,
  getEmployeeAssignments,
  createEmployeeHandler,
  updateEmployeeHandler,
  deleteEmployeeHandler,
} from "../controllers/employeeController.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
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
  requirePermission("employees:read"),
  getEmployeeAssignments,
);
router.post(
  "/",
  requirePermission("employees:manage"),
  requireBody(),
  createEmployeeHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requirePermission("employees:manage"),
  requireBody({ nonEmpty: true }),
  updateEmployeeHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requirePermission("employees:manage"),
  requireBody({ nonEmpty: true }),
  updateEmployeeHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requirePermission("employees:manage"),
  deleteEmployeeHandler,
);

export default router;
