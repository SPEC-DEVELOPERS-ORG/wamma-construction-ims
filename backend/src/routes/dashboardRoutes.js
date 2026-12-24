import { Router } from "express";
import {
  getSummaryHandler,
  getFinanceDashboardHandler,
  getOperationsDashboardHandler
} from "../controllers/dashboardController.js";
import { protect, requireCompany, requirePermission, requireRole } from "../middleware/authMiddleware.js";
import { ROLES } from "../constants/roles.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/summary", requirePermission("reports:read"), getSummaryHandler);
router.get("/finance", requirePermission("finance:read"), getFinanceDashboardHandler);
router.get(
  "/operations",
  requirePermission("reports:read"),
  requireRole(
    ROLES.ADMINISTRATOR,
    ROLES.PROJECT_MANAGER,
    ROLES.DEPARTMENT_MANAGER,
    ROLES.PROCUREMENT_OFFICER,
    ROLES.STOREKEEPER,
    ROLES.FINANCE_OFFICER
  ),
  getOperationsDashboardHandler
);

export default router;
