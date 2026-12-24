import { Router } from "express";
import {
  getSummaryHandler,
  getFinanceDashboardHandler,
  getOperationsDashboardHandler
} from "../controllers/dashboardController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/summary", requirePermission("reports:read"), getSummaryHandler);
router.get("/finance", requirePermission("finance:read"), getFinanceDashboardHandler);
router.get("/operations", requirePermission("reports:read"), getOperationsDashboardHandler);

export default router;
