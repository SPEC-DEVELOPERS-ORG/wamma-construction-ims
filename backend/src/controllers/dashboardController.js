import {
  getDashboardSummary,
  getFinanceDashboard,
  getOperationsDashboard
} from "../services/dashboardService.js";
import { hasPermission } from "../constants/roles.js";

export async function getSummaryHandler(req, res) {
  const includeFinance = hasPermission(req.user.role, "finance:read");
  const summary = await getDashboardSummary(req.user.companyId, { includeFinance });
  res.json({ success: true, data: summary });
}

export async function getFinanceDashboardHandler(req, res) {
  const data = await getFinanceDashboard(req.user.companyId);
  res.json({ success: true, data });
}

export async function getOperationsDashboardHandler(req, res) {
  const data = await getOperationsDashboard(req.user.companyId);
  res.json({ success: true, data });
}
