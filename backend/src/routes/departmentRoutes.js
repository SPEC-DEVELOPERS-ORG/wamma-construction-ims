import { Router } from "express";
import {
  getAllDepartments,
  getDepartmentById,
  createDepartmentHandler,
  updateDepartmentHandler,
  deleteDepartmentHandler,
} from "../controllers/departmentController.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/", requirePermission("departments:read"), getAllDepartments);
router.get("/:id", requirePermission("departments:read"), getDepartmentById);
router.post("/", requirePermission("departments:manage"), createDepartmentHandler);
router.put("/:id", requirePermission("departments:manage"), updateDepartmentHandler);
router.delete("/:id", requirePermission("departments:manage"), deleteDepartmentHandler);

export default router;
