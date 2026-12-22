import {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice
} from "../services/financeService.js";

import { parsePagination } from "../utils/pagination.js";

// --- Expenses ---
export async function getAllExpenses(req, res) {
  const { projectId, category, status } = req.query;
  const pagination = parsePagination(req.query);
  const expenses = await listExpenses({
    companyId: req.user.companyId,
    projectId: projectId ? Number(projectId) : undefined,
    category,
    status,
    ...pagination
  });
  res.json({ success: true, data: expenses });
}

export async function getExpenseById(req, res) {
  const expense = await getExpense(Number(req.params.id), req.user.companyId);
  res.json({ success: true, data: expense });
}

export async function createExpenseHandler(req, res) {
  const expense = await createExpense({ ...req.body, recorded_by: req.user.id }, req.user.companyId);
  res.status(201).json({ success: true, data: expense });
}

export async function updateExpenseHandler(req, res) {
  const expense = await updateExpense(Number(req.params.id), req.body, req.user.companyId);
  res.json({ success: true, data: expense });
}

export async function deleteExpenseHandler(req, res) {
  await deleteExpense(Number(req.params.id), req.user.companyId);
  res.json({ success: true, message: "Expense deleted" });
}

// --- Invoices ---
export async function getAllInvoices(req, res) {
  const { projectId, status } = req.query;
  const pagination = parsePagination(req.query);
  const invoices = await listInvoices({
    companyId: req.user.companyId,
    projectId: projectId ? Number(projectId) : undefined,
    status,
    ...pagination
  });
  res.json({ success: true, data: invoices });
}

export async function getInvoiceById(req, res) {
  const invoice = await getInvoice(Number(req.params.id), req.user.companyId);
  res.json({ success: true, data: invoice });
}

export async function createInvoiceHandler(req, res) {
  const invoice = await createInvoice({ ...req.body, created_by: req.user.id }, req.user.companyId);
  res.status(201).json({ success: true, data: invoice });
}

export async function updateInvoiceHandler(req, res) {
  const invoice = await updateInvoice(Number(req.params.id), req.body, req.user.companyId);
  res.json({ success: true, data: invoice });
}

export async function deleteInvoiceHandler(req, res) {
  await deleteInvoice(Number(req.params.id), req.user.companyId);
  res.json({ success: true, message: "Invoice deleted" });
}
