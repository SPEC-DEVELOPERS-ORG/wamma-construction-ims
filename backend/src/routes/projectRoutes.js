import { Router } from "express";
import {
  getAllProjects,
  getProjectById,
  createProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
  getProjectAssignments,
  assignEmployeeToProjectHandler,
  unassignEmployeeFromProjectHandler,
} from "../controllers/projectController.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/", requirePermission("projects:read"), getAllProjects);
router.get("/:id", requirePermission("projects:read"), getProjectById);
router.post("/", requirePermission("projects:manage"), createProjectHandler);
router.put("/:id", requirePermission("projects:manage"), updateProjectHandler);
router.delete("/:id", requirePermission("projects:manage"), deleteProjectHandler);

router.get("/:id/assignments", requirePermission("projects:read"), getProjectAssignments);
router.post("/:id/assignments", requirePermission("projects:manage"), assignEmployeeToProjectHandler);
router.delete("/:id/assignments/:employeeId", requirePermission("projects:manage"), unassignEmployeeFromProjectHandler);

export default router;
