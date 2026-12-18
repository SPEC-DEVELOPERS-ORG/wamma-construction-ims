import { Router } from "express";
import { getSummaryHandler, getFinanceDashboardHandler } from "../controllers/dashboardController.js";

const router = Router();

router.get("/summary", getSummaryHandler);
router.get("/finance", getFinanceDashboardHandler);

export default router;
