import {
  findAllExpenses,
  findExpenseById,
  findAllInvoices,
  findInvoiceById
} from "../models/financeModel.js";
import { findProjectById } from "../models/projectModel.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";

const VALID_EXPENSE_STATUSES = new Set(["pending", "approved", "rejected", "paid"]);
const VALID_INVOICE_STATUSES = new Set(["draft", "issued", "paid", "overdue", "cancelled"]);

// --- Expenses ---
export async function listExpenses(filters) {
  return findAllExpenses(filters);
}

export async function getExpense(id) {
  const expense = await findExpenseById(id);
  if (!expense) throw httpError(404, "Expense not found");
  return expense;
}

export async function createExpense(payload) {
  const { project_id, recorded_by = null, category, description, amount, expense_date = null, status = "pending" } = payload;

  if (!project_id) throw httpError(400, "project_id is required");
  if (!category || !String(category).trim()) throw httpError(400, "category is required");
  if (!description || !String(description).trim()) throw httpError(400, "description is required");

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw httpError(400, "amount must be a positive number");
  }
  if (!VALID_EXPENSE_STATUSES.has(status)) {
    throw httpError(400, "Invalid expense status");
  }

  const project = await findProjectById(project_id);
  if (!project) throw httpError(404, "Project not found");

  return withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO expenses (project_id, recorded_by, category, description, amount, expense_date, status)
       VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_DATE), ?)`,
      [project_id, recorded_by, String(category).trim(), String(description).trim(), numAmount, expense_date, status]
    );
    return findExpenseById(result.insertId, conn);
  });
}

export async function updateExpense(id, payload) {
  if (payload.status !== undefined && !VALID_EXPENSE_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid expense status");
  }
  if (payload.amount !== undefined) {
    const numAmount = Number(payload.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw httpError(400, "amount must be a positive number");
    }
  }

  return withTransaction(async (conn) => {
    const existing = await findExpenseById(id, conn);
    if (!existing) throw httpError(404, "Expense not found");

    const allowed = ["category", "description", "amount", "expense_date", "status"];
    const fields = [];
    const values = [];
    for (const key of allowed) {
      if (payload[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(payload[key]);
      }
    }
    if (fields.length === 0) return existing;

    values.push(id);
    await conn.query(`UPDATE expenses SET ${fields.join(", ")} WHERE id = ?`, values);
    return findExpenseById(id, conn);
  });
}

export async function deleteExpense(id) {
  return withTransaction(async (conn) => {
    const [result] = await conn.query(`DELETE FROM expenses WHERE id = ?`, [id]);
    if (result.affectedRows === 0) throw httpError(404, "Expense not found");
  });
}

// --- Invoices ---
export async function listInvoices(filters) {
  return findAllInvoices(filters);
}

export async function getInvoice(id) {
  const invoice = await findInvoiceById(id);
  if (!invoice) throw httpError(404, "Invoice not found");
  return invoice;
}

export async function createInvoice(payload) {
  const { invoice_number, project_id, created_by = null, amount, issue_date = null, due_date, status = "draft" } = payload;

  if (!invoice_number || !String(invoice_number).trim()) throw httpError(400, "invoice_number is required");
  if (!project_id) throw httpError(400, "project_id is required");
  if (!due_date) throw httpError(400, "due_date is required");

  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw httpError(400, "amount must be a positive number");
  }
  if (!VALID_INVOICE_STATUSES.has(status)) {
    throw httpError(400, "Invalid invoice status");
  }

  const project = await findProjectById(project_id);
  if (!project) throw httpError(404, "Project not found");

  try {
    return await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `INSERT INTO invoices (invoice_number, project_id, created_by, amount, issue_date, due_date, status)
         VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_DATE), ?, ?)`,
        [String(invoice_number).trim(), project_id, created_by, numAmount, issue_date, due_date, status]
      );
      return findInvoiceById(result.insertId, conn);
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Invoice with this invoice_number already exists");
    }
    throw err;
  }
}

export async function updateInvoice(id, payload) {
  if (payload.status !== undefined && !VALID_INVOICE_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid invoice status");
  }
  if (payload.amount !== undefined) {
    const numAmount = Number(payload.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw httpError(400, "amount must be a positive number");
    }
  }

  try {
    return await withTransaction(async (conn) => {
      const existing = await findInvoiceById(id, conn);
      if (!existing) throw httpError(404, "Invoice not found");

      const allowed = ["invoice_number", "amount", "issue_date", "due_date", "status"];
      const fields = [];
      const values = [];
      for (const key of allowed) {
        if (payload[key] !== undefined) {
          fields.push(`${key} = ?`);
          values.push(payload[key]);
        }
      }
      if (fields.length === 0) return existing;

      values.push(id);
      await conn.query(`UPDATE invoices SET ${fields.join(", ")} WHERE id = ?`, values);
      return findInvoiceById(id, conn);
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Invoice with this invoice_number already exists");
    }
    throw err;
  }
}

export async function deleteInvoice(id) {
  return withTransaction(async (conn) => {
    const [result] = await conn.query(`DELETE FROM invoices WHERE id = ?`, [id]);
    if (result.affectedRows === 0) throw httpError(404, "Invoice not found");
  });
}
