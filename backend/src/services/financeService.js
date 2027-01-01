
import {
  findAllExpenses,
  findExpenseById,
  findAllInvoices,
  findInvoiceById,
} from "../models/financeModel.js";
import { findProjectByIdForCompany } from "../models/projectModel.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";

const VALID_EXPENSE_STATUSES = new Set([
  "pending",
  "approved",
  "rejected",
  "paid",
]);

const VALID_INVOICE_STATUSES = new Set([
  "draft",
  "issued",
  "paid",
  "overdue",
  "cancelled",
]);

function checkDate(value, name) {
  const text = String(value);
  const parsed = new Date(`${text}T00:00:00Z`);

  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().startsWith(text);

  if (!valid) {
    throw httpError(400, `${name} must be a valid date (YYYY-MM-DD)`);
  }
}

function checkFields(payload, dates, texts, creating = false) {
  for (const key of dates) {
    const value = payload[key];

    if (value !== undefined && !(creating && value === null)) {
      checkDate(value, key);
    }
  }

  for (const key of texts) {
    if (
      payload[key] !== undefined &&
      !String(payload[key] ?? "").trim()
    ) {
      throw httpError(400, `${key} cannot be empty`);
    }
  }

  if (
    payload.issue_date &&
    payload.due_date &&
    payload.due_date < payload.issue_date
  ) {
    throw httpError(400, "due_date cannot be before issue_date");
  }
}

// --- Expenses ---

export async function listExpenses(filters) {
  return findAllExpenses(filters);
}

export async function getExpense(id, companyId) {
  const expense = await findExpenseById(id, companyId);

  if (!expense) {
    throw httpError(404, "Expense not found");
  }

  return expense;
}

export async function createExpense(payload, companyId) {
  checkFields(payload, ["expense_date"], [], true);

  const {
    project_id,
    recorded_by = null,
    category,
    description,
    amount,
    expense_date = null,
    status = "pending",
  } = payload;

  if (!project_id) {
    throw httpError(400, "project_id is required");
  }

  if (!category || !String(category).trim()) {
    throw httpError(400, "category is required");
  }

  if (!description || !String(description).trim()) {
    throw httpError(400, "description is required");
  }

  const numAmount = Number(amount);

  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw httpError(400, "amount must be a positive number");
  }

  if (!VALID_EXPENSE_STATUSES.has(status)) {
    throw httpError(400, "Invalid expense status");
  }

  return withTransaction(async (conn) => {
    const project = await findProjectByIdForCompany(
      project_id,
      companyId,
      conn
    );

    if (!project) {
      throw httpError(404, "Project not found for this company");
    }

    const [result] = await conn.query(
      `INSERT INTO expenses
        (company_id, project_id, recorded_by, category, description, amount, expense_date, status)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_DATE), ?)`,
      [
        companyId,
        project_id,
        recorded_by,
        String(category).trim(),
        String(description).trim(),
        numAmount,
        expense_date,
        status,
      ]
    );

    return findExpenseById(result.insertId, companyId, conn);
  });
}

export async function updateExpense(id, payload, companyId) {
  checkFields(payload, ["expense_date"], ["category", "description"]);

  if (
    payload.status !== undefined &&
    !VALID_EXPENSE_STATUSES.has(payload.status)
  ) {
    throw httpError(400, "Invalid expense status");
  }

  if (payload.amount !== undefined) {
    const numAmount = Number(payload.amount);

    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      throw httpError(400, "amount must be a positive number");
    }
  }

  return withTransaction(async (conn) => {
    const existing = await findExpenseById(id, companyId, conn);

    if (!existing) {
      throw httpError(404, "Expense not found");
    }

    const allowed = [
      "category",
      "description",
      "amount",
      "expense_date",
      "status",
    ];

    const fields = [];
    const values = [];

    for (const key of allowed) {
      if (payload[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(payload[key]);
      }
    }

    if (fields.length === 0) {
      return existing;
    }

    values.push(id, companyId);

    await conn.query(
      `UPDATE expenses SET ${fields.join(", ")}
       WHERE id = ? AND company_id = ?`,
      values
    );

    return findExpenseById(id, companyId, conn);
  });
}

export async function deleteExpense(id, companyId) {
  return withTransaction(async (conn) => {
    const [result] = await conn.query(
      `DELETE FROM expenses WHERE id = ? AND company_id = ?`,
      [id, companyId]
    );

    if (result.affectedRows === 0) {
      throw httpError(404, "Expense not found");
    }
  });
}

// --- Invoices ---

export async function listInvoices(filters) {
  return findAllInvoices(filters);
}

export async function getInvoice(id, companyId) {
  const invoice = await findInvoiceById(id, companyId);

  if (!invoice) {
    throw httpError(404, "Invoice not found");
  }

  return invoice;
}

export async function createInvoice(payload, companyId) {
  checkFields(payload, ["issue_date", "due_date"], [], true);

  const {
    invoice_number,
    project_id,
    created_by = null,
    amount,
    issue_date = null,
    due_date,
    status = "draft",
  } = payload;

  if (!invoice_number || !String(invoice_number).trim()) {
    throw httpError(400, "invoice_number is required");
  }

  if (!project_id) {
    throw httpError(400, "project_id is required");
  }

  if (!due_date) {
    throw httpError(400, "due_date is required");
  }

  const numAmount = Number(amount);

  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw httpError(400, "amount must be a positive number");
  }

  if (!VALID_INVOICE_STATUSES.has(status)) {
    throw httpError(400, "Invalid invoice status");
  }

  try {
    return await withTransaction(async (conn) => {
      const project = await findProjectByIdForCompany(
        project_id,
        companyId,
        conn
      );

      if (!project) {
        throw httpError(404, "Project not found for this company");
      }

      const [result] = await conn.query(
        `INSERT INTO invoices
          (company_id, invoice_number, project_id, created_by, amount, issue_date, due_date, status)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_DATE), ?, ?)`,
        [
          companyId,
          String(invoice_number).trim(),
          project_id,
          created_by,
          numAmount,
          issue_date,
          due_date,
          status,
        ]
      );

      return findInvoiceById(result.insertId, companyId, conn);
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Invoice with this invoice_number already exists");
    }

    throw err;
  }
}

export async function updateInvoice(id, payload, companyId) {
  if (
    payload.status !== undefined &&
    !VALID_INVOICE_STATUSES.has(payload.status)
  ) {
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
      const existing = await findInvoiceById(id, companyId, conn);

      if (!existing) {
        throw httpError(404, "Invoice not found");
      }

      checkFields(
        payload,
        ["issue_date", "due_date"],
        ["invoice_number"]
      );

      const nextIssueDate =
        payload.issue_date !== undefined
          ? payload.issue_date
          : existing.issue_date;

      const nextDueDate =
        payload.due_date !== undefined
          ? payload.due_date
          : existing.due_date;

      const issueDate = nextIssueDate instanceof Date
        ? nextIssueDate.toISOString().slice(0, 10)
        : String(nextIssueDate).slice(0, 10);

      const dueDate = nextDueDate instanceof Date
        ? nextDueDate.toISOString().slice(0, 10)
        : String(nextDueDate).slice(0, 10);

      if (dueDate < issueDate) {
        throw httpError(400, "due_date cannot be before issue_date");
      }

      const allowed = [
        "invoice_number",
        "amount",
        "issue_date",
        "due_date",
        "status",
      ];

      const fields = [];
      const values = [];

      for (const key of allowed) {
        if (payload[key] !== undefined) {
          fields.push(`${key} = ?`);
          values.push(payload[key]);
        }
      }

      if (fields.length === 0) {
        return existing;
      }

      values.push(id, companyId);

      await conn.query(
        `UPDATE invoices SET ${fields.join(", ")}
         WHERE id = ? AND company_id = ?`,
        values
      );

      return findInvoiceById(id, companyId, conn);
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Invoice with this invoice_number already exists");
    }

    throw err;
  }
}

export async function deleteInvoice(id, companyId) {
  return withTransaction(async (conn) => {
    const [result] = await conn.query(
      `DELETE FROM invoices WHERE id = ? AND company_id = ?`,
      [id, companyId]
    );

    if (result.affectedRows === 0) {
      throw httpError(404, "Invoice not found");
    }
  });
}
