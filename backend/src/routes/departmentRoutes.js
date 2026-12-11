import { Router } from "express";
import {
  getAllDepartments,
  getDepartmentById,
  createDepartmentHandler,
  updateDepartmentHandler,
  deleteDepartmentHandler
} from "../controllers/departmentController.js";

const router = Router();

router.get("/", getAllDepartments);
router.get("/:id", getDepartmentById);
router.post("/", createDepartmentHandler);
router.put("/:id", updateDepartmentHandler);
router.delete("/:id", deleteDepartmentHandler);

export default router;
