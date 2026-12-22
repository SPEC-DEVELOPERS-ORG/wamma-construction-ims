import { Router } from "express";
import {
  getAllMaterialRequests,
  getMaterialRequestById,
  submitMaterialRequestHandler,
  approveMaterialRequestHandler,
  rejectMaterialRequestHandler
} from "../controllers/materialRequestController.js";
import { protect, requireCompany, requirePermission, requireRole } from "../middleware/authMiddleware.js";
import { ROLES } from "../constants/roles.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllMaterialRequests);
router.get("/:id", requirePermission("inventory:read"), getMaterialRequestById);
router.post("/", submitMaterialRequestHandler);
router.post(
  "/:id/approve",
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  approveMaterialRequestHandler
);
router.post(
  "/:id/reject",
  requireRole(ROLES.ADMINISTRATOR, ROLES.PROJECT_MANAGER),
  rejectMaterialRequestHandler
);

export default router;
