import db from "../config/database.js";

export async function getDashboardSummary(companyId, { includeFinance = false } = {}) {
  const [[projects]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(p.status = 'active'), 0) AS active
     FROM projects p
     WHERE p.company_id = ?
     OR EXISTS (
       SELECT 1 FROM company_memberships cm
       WHERE cm.company_id = ? AND cm.project_id = p.id AND cm.status = 'ACTIVE'
     )
     OR EXISTS (
       SELECT 1 FROM material_requests mr
       WHERE mr.company_id = ? AND mr.project_id = p.id
     )
     OR EXISTS (
       SELECT 1 FROM expenses e
       WHERE e.company_id = ? AND e.project_id = p.id
     )
     OR EXISTS (
       SELECT 1 FROM invoices i
       WHERE i.company_id = ? AND i.project_id = p.id
     )`,
    [companyId, companyId, companyId, companyId, companyId]
  );
  const [[employees]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(emp.status = 'active'), 0) AS active
     FROM employees emp
     WHERE EXISTS (
       SELECT 1
       FROM users u
       INNER JOIN company_memberships cm ON cm.user_id = u.id
       WHERE u.employee_id = emp.id
         AND cm.company_id = ?
         AND cm.status = 'ACTIVE'
     )`,
    [companyId]
  );
  const [[requests]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(status = 'pending'), 0) AS pending
     FROM material_requests WHERE company_id = ?`,
    [companyId]
  );
  const [[materials]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(quantity_in_stock <= reorder_level), 0) AS low_stock
     FROM materials WHERE company_id = ?`,
    [companyId]
  );
  const [[purchaseOrders]] = await db.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(total_amount), 0) AS total_amount
     FROM purchase_orders WHERE company_id = ?`,
    [companyId]
  );

  const summary = {
    projects,
    employees,
    material_requests: requests,
    materials,
    purchase_orders: purchaseOrders
  };

  if (includeFinance) {
    const [[expenses]] = await db.query(
      `SELECT COUNT(*) AS total, COALESCE(SUM(amount), 0) AS total_amount
       FROM expenses WHERE company_id = ?`,
      [companyId]
    );
    const [[invoices]] = await db.query(
      `SELECT COUNT(*) AS total, COALESCE(SUM(amount), 0) AS total_amount
       FROM invoices WHERE company_id = ?`,
      [companyId]
    );
    summary.expenses = expenses;
    summary.invoices = invoices;
  }

  return summary;
}

export async function getFinanceDashboard(companyId) {
  const [expensesByStatus] = await db.query(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_amount
     FROM expenses
     WHERE company_id = ?
     GROUP BY status`,
    [companyId]
  );
  const [invoicesByStatus] = await db.query(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total_amount
     FROM invoices
     WHERE company_id = ?
     GROUP BY status`,
    [companyId]
  );
  const [expensesByProject] = await db.query(
    `SELECT p.id AS project_id, p.name AS project_name,
            COUNT(e.id) AS expense_count, COALESCE(SUM(e.amount), 0) AS total_expenses
     FROM projects p
     INNER JOIN expenses e ON e.project_id = p.id AND e.company_id = ?
     GROUP BY p.id, p.name
     ORDER BY total_expenses DESC`,
    [companyId]
  );

  return {
    expenses_by_status: expensesByStatus,
    invoices_by_status: invoicesByStatus,
    expenses_by_project: expensesByProject
  };
}

export async function getOperationsDashboard(companyId) {
  const [lowStockMaterials] = await db.query(
    `SELECT id, sku, name, category, unit, quantity_in_stock, reorder_level
     FROM materials
     WHERE company_id = ? AND quantity_in_stock <= reorder_level
     ORDER BY (reorder_level - quantity_in_stock) DESC, name ASC
     LIMIT 10`,
    [companyId]
  );

  const [pendingRequests] = await db.query(
    `SELECT mr.id, mr.project_id, p.name AS project_name, mr.requested_by,
            u.full_name AS requester_name, mr.needed_by, mr.created_at
     FROM material_requests mr
     INNER JOIN projects p ON p.id = mr.project_id
     LEFT JOIN users u ON u.id = mr.requested_by
     WHERE mr.company_id = ? AND mr.status = 'pending'
     ORDER BY mr.created_at DESC
     LIMIT 10`,
    [companyId]
  );

  const [recentMovements] = await db.query(
    `SELECT sm.id, sm.material_id, m.name AS material_name, m.sku, m.unit,
            sm.movement_type, sm.quantity, sm.resulting_quantity,
            sm.reference, sm.notes, sm.performed_by,
            u.full_name AS performed_by_name,
            sm.from_project_id, fp.name AS from_project_name,
            sm.to_project_id, tp.name AS to_project_name,
            sm.occurred_at
     FROM stock_movements sm
     INNER JOIN materials m ON m.id = sm.material_id AND m.company_id = sm.company_id
     LEFT JOIN projects fp ON fp.id = sm.from_project_id
     LEFT JOIN projects tp ON tp.id = sm.to_project_id
     LEFT JOIN users u ON u.id = sm.performed_by
     WHERE sm.company_id = ?
     ORDER BY sm.occurred_at DESC
     LIMIT 10`,
    [companyId]
  );

  return {
    low_stock_materials: lowStockMaterials,
    pending_material_requests: pendingRequests,
    recent_stock_movements: recentMovements
  };
}
