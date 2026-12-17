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

const router = Router();

router.use(protect);

router.get("/", requirePermission("employees:read"), getAllEmployees);
router.get("/:id", requirePermission("employees:read"), getEmployeeById);
router.get("/:id/projects", requirePermission("employees:read"), getEmployeeAssignments);
router.post("/", requirePermission("employees:manage"), createEmployeeHandler);
router.put("/:id", requirePermission("employees:manage"), updateEmployeeHandler);
router.delete("/:id", requirePermission("employees:manage"), deleteEmployeeHandler);

export default router;
