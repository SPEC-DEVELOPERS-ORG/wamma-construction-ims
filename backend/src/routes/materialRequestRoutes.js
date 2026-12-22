import { Router } from "express";
import {
  getAllMaterialRequests,
  getMaterialRequestById,
  submitMaterialRequestHandler,
  approveMaterialRequestHandler,
  rejectMaterialRequestHandler
} from "../controllers/materialRequestController.js";
import {
  protect,
  requireAnyPermission,
  requireCompany,
  requirePermission,
  requireRole,
} from "../middleware/authMiddleware.js";
import { ROLES } from "../constants/roles.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllMaterialRequests);
router.get("/:id", requirePermission("inventory:read"), getMaterialRequestById);
router.post(
  "/",
  requireAnyPermission("requests:submit", "inventory:submit"),
  submitMaterialRequestHandler
);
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
