import { getDashboardSummary, getFinanceDashboard } from "../services/dashboardService.js";

export async function getSummaryHandler(req, res) {
  const summary = await getDashboardSummary(req.user.companyId);
  res.json({ success: true, data: summary });
}

export async function getFinanceDashboardHandler(req, res) {
  const data = await getFinanceDashboard(req.user.companyId);
  res.json({ success: true, data });
}
