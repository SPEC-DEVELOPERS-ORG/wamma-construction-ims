import { Router } from "express";
import {
  getAllMaterialRequests,
  getMaterialRequestById,
  getMaterialRequestLogsHandler,
  submitMaterialRequestHandler,
  approveMaterialRequestHandler,
  rejectMaterialRequestHandler
} from "../controllers/materialRequestController.js";
import {
  protect,
  requireAnyPermission,
  requireCompany,
  requirePermission,
} from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllMaterialRequests);
router.get("/:id", requirePermission("inventory:read"), getMaterialRequestById);
router.get("/:id/logs", requirePermission("inventory:read"), getMaterialRequestLogsHandler);
router.post(
  "/",
  requireAnyPermission("requests:submit", "inventory:submit"),
  submitMaterialRequestHandler
);
router.post(
  "/:id/approve",
  requirePermission("requests:approve"),
  approveMaterialRequestHandler
);
router.post(
  "/:id/reject",
  requirePermission("requests:approve"),
  rejectMaterialRequestHandler
);

export default router;
