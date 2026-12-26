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
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/expenses", requirePermission("finance:read"), getAllExpenses);
router.get("/expenses/:id", requirePermission("finance:read"), getExpenseById);
router.post("/expenses", requirePermission("finance:manage"), createExpenseHandler);
router.put("/expenses/:id", requirePermission("finance:manage"), updateExpenseHandler);
router.delete("/expenses/:id", requirePermission("finance:manage"), deleteExpenseHandler);

router.get("/invoices", requirePermission("finance:read"), getAllInvoices);
router.get("/invoices/:id", requirePermission("finance:read"), getInvoiceById);
router.post("/invoices", requirePermission("finance:manage"), createInvoiceHandler);
router.put("/invoices/:id", requirePermission("finance:manage"), updateInvoiceHandler);
router.delete("/invoices/:id", requirePermission("finance:manage"), deleteInvoiceHandler);

export default router;
