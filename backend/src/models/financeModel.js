import db from "../config/database.js";

// --- Expenses ---
export async function findAllExpenses({ projectId, category, status, limit = 50, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (projectId) {
    conditions.push("e.project_id = ?");
    params.push(projectId);
  }
  if (category) {
    conditions.push("e.category = ?");
    params.push(category);
  }
  if (status) {
    conditions.push("e.status = ?");
    params.push(status);
  }

  params.push(limit, offset);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const [rows] = await db.query(
    `SELECT e.id, e.project_id, p.name AS project_name, e.recorded_by,
            e.category, e.description, e.amount, e.expense_date, e.status,
            e.created_at, e.updated_at
     FROM expenses e
     INNER JOIN projects p ON p.id = e.project_id
     ${where}
     ORDER BY e.expense_date DESC, e.created_at DESC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findExpenseById(id, conn = db) {
  const [rows] = await conn.query(
    `SELECT e.id, e.project_id, p.name AS project_name, e.recorded_by,
            e.category, e.description, e.amount, e.expense_date, e.status,
            e.created_at, e.updated_at
     FROM expenses e
     INNER JOIN projects p ON p.id = e.project_id
     WHERE e.id = ?`,
    [id]
  );
  return rows[0] || null;
}

// --- Invoices ---
export async function findAllInvoices({ projectId, status, limit = 50, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (projectId) {
    conditions.push("i.project_id = ?");
    params.push(projectId);
  }
  if (status) {
    conditions.push("i.status = ?");
    params.push(status);
  }

  params.push(limit, offset);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const [rows] = await db.query(
    `SELECT i.id, i.invoice_number, i.project_id, p.name AS project_name,
            i.created_by, i.amount, i.issue_date, i.due_date, i.status,
            i.created_at, i.updated_at
     FROM invoices i
     INNER JOIN projects p ON p.id = i.project_id
     ${where}
     ORDER BY i.issue_date DESC, i.created_at DESC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findInvoiceById(id, conn = db) {
  const [rows] = await conn.query(
    `SELECT i.id, i.invoice_number, i.project_id, p.name AS project_name,
            i.created_by, i.amount, i.issue_date, i.due_date, i.status,
            i.created_at, i.updated_at
     FROM invoices i
     INNER JOIN projects p ON p.id = i.project_id
     WHERE i.id = ?`,
    [id]
  );
  return rows[0] || null;
}
