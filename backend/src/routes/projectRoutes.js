import { Router } from "express";
import {
  getAllProjects,
  getProjectById,
  createProjectHandler,
  updateProjectHandler,
  deleteProjectHandler,
  getProjectAssignments,
  assignEmployeeToProjectHandler,
  unassignEmployeeFromProjectHandler
} from "../controllers/projectController.js";

const router = Router();

router.get("/", getAllProjects);
router.get("/:id", getProjectById);
router.post("/", createProjectHandler);
router.put("/:id", updateProjectHandler);
router.delete("/:id", deleteProjectHandler);

router.get("/:id/assignments", getProjectAssignments);
router.post("/:id/assignments", assignEmployeeToProjectHandler);
router.delete("/:id/assignments/:employeeId", unassignEmployeeFromProjectHandler);

export default router;
