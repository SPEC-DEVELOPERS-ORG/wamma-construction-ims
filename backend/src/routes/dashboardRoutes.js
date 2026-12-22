import { Router } from "express";
import { getSummaryHandler, getFinanceDashboardHandler } from "../controllers/dashboardController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/summary", requirePermission("reports:read"), getSummaryHandler);
router.get("/finance", requirePermission("finance:read"), getFinanceDashboardHandler);

export default router;
