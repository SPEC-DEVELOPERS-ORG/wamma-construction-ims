import db from "../config/database.js";

export async function getDashboardSummary(companyId) {
  const [[projects]] = await db.query(
    `SELECT COUNT(*) AS total, SUM(status = 'active') AS active FROM projects`
  );
  const [[employees]] = await db.query(
    `SELECT COUNT(*) AS total, SUM(status = 'active') AS active FROM employees`
  );
  const [[requests]] = await db.query(
    `SELECT COUNT(*) AS total, SUM(status = 'pending') AS pending FROM material_requests WHERE company_id = ?`,
    [companyId]
  );
  const [[materials]] = await db.query(
    `SELECT COUNT(*) AS total, SUM(quantity_in_stock <= reorder_level) AS low_stock FROM materials`
  );
  const [[purchaseOrders]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(total_amount), 0) AS total_amount FROM purchase_orders WHERE company_id = ?`,
    [companyId]
  );
  const [[expenses]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(amount), 0) AS total_amount FROM expenses`
  );
  const [[invoices]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(amount), 0) AS total_amount FROM invoices`
  );

  return {
    projects,
    employees,
    material_requests: requests,
    materials,
    purchase_orders: purchaseOrders,
    expenses,
    invoices
  };
}

export async function getFinanceDashboard() {
  const [expensesByStatus] = await db.query(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_amount
     FROM expenses GROUP BY status`
  );
  const [invoicesByStatus] = await db.query(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_amount
     FROM invoices GROUP BY status`
  );
  const [expensesByProject] = await db.query(
    `SELECT p.id AS project_id, p.name AS project_name,
            COUNT(e.id) AS expense_count, COALESCE(SUM(e.amount), 0) AS total_expenses
     FROM projects p
     LEFT JOIN expenses e ON e.project_id = p.id
     GROUP BY p.id, p.name
     ORDER BY total_expenses DESC`
  );

  return {
    expenses_by_status: expensesByStatus,
    invoices_by_status: invoicesByStatus,
    expenses_by_project: expensesByProject
  };
}
