import { Router } from "express";
import {
  getAllProjects,
  getProjectById,
  createProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
  getProjectAssignments,
  assignEmployeeToProjectHandler,
  updateProjectAssignmentHandler,
  unassignEmployeeFromProjectHandler,
} from "../controllers/projectController.js";
import milestoneRoutes from "./milestoneRoutes.js";
import taskRoutes from "./taskRoutes.js";
import attendanceRoutes from "./attendanceRoutes.js";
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

router.get("/", requirePermission("projects:read"), getAllProjects);
router.get(
  "/:id",
  validateIdParam("id"),
  requirePermission("projects:read"),
  getProjectById,
);
router.post(
  "/",
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody(),
  createProjectHandler,
);
router.put(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody({ nonEmpty: true }),
  updateProjectHandler,
);
router.patch(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody({ nonEmpty: true }),
  updateProjectHandler,
);
router.delete(
  "/:id",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR),
  deleteProjectHandler,
);

// Project Assignments
router.get(
  "/:id/assignments",
  validateIdParam("id"),
  requirePermission("assignments:read"),
  getProjectAssignments,
);
router.post(
  "/:id/assignments",
  validateIdParam("id"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody(),
  assignEmployeeToProjectHandler,
);
router.patch(
  "/:id/assignments/:employeeId",
  validateIdParam("id", "employeeId"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  requireBody({ nonEmpty: true }),
  updateProjectAssignmentHandler,
);
router.delete(
  "/:id/assignments/:employeeId",
  validateIdParam("id", "employeeId"),
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  unassignEmployeeFromProjectHandler,
);

// Nested project resources
router.use("/:projectId/milestones", validateIdParam("projectId"), milestoneRoutes);
router.use("/:projectId/tasks", validateIdParam("projectId"), taskRoutes);
router.use("/:projectId/attendance", validateIdParam("projectId"), attendanceRoutes);

export default router;
