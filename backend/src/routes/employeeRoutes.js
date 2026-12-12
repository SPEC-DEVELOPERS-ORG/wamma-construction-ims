import { Router } from "express";
import {
  getAllEmployees,
  getEmployeeById,
  getEmployeeAssignments,
  createEmployeeHandler,
  updateEmployeeHandler,
  deleteEmployeeHandler
} from "../controllers/employeeController.js";

const router = Router();

router.get("/", getAllEmployees);
router.get("/:id", getEmployeeById);
router.get("/:id/projects", getEmployeeAssignments);
router.post("/", createEmployeeHandler);
router.put("/:id", updateEmployeeHandler);
router.delete("/:id", deleteEmployeeHandler);

export default router;
