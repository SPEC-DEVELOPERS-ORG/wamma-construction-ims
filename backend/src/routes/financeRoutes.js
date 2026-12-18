import { Router } from "express";
import {
  getAllExpenses,
  getExpenseById,
  createExpenseHandler,
  updateExpenseHandler,
  deleteExpenseHandler,
  getAllInvoices,
  getInvoiceById,
  createInvoiceHandler,
  updateInvoiceHandler,
  deleteInvoiceHandler
} from "../controllers/financeController.js";

const router = Router();

router.get("/expenses", getAllExpenses);
router.get("/expenses/:id", getExpenseById);
router.post("/expenses", createExpenseHandler);
router.put("/expenses/:id", updateExpenseHandler);
router.delete("/expenses/:id", deleteExpenseHandler);

router.get("/invoices", getAllInvoices);
router.get("/invoices/:id", getInvoiceById);
router.post("/invoices", createInvoiceHandler);
router.put("/invoices/:id", updateInvoiceHandler);
router.delete("/invoices/:id", deleteInvoiceHandler);

export default router;
