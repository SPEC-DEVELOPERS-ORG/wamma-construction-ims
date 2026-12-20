import { Router } from "express";
import {
  getAllMaterialRequests,
  getMaterialRequestById,
  submitMaterialRequestHandler,
  approveMaterialRequestHandler,
  rejectMaterialRequestHandler
} from "../controllers/materialRequestController.js";
import { protect, requireCompany, requirePermission, requireRole } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllMaterialRequests);
router.get("/:id", requirePermission("inventory:read"), getMaterialRequestById);
router.post("/", submitMaterialRequestHandler);
router.post(
  "/:id/approve",
  requireRole("admin", "general_manager", "department_manager", "project_manager"),
  approveMaterialRequestHandler
);
router.post(
  "/:id/reject",
  requireRole("admin", "general_manager", "department_manager", "project_manager"),
  rejectMaterialRequestHandler
);

export default router;
