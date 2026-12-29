import { Router } from "express";
import {
  getAllSuppliers,
  getSupplierById,
  createSupplierHandler,
  updateSupplierHandler,
  deleteSupplierHandler
} from "../controllers/supplierController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";
import { requireBody } from "../middleware/validateWorkforce.js";
import { validateIdParam } from "../utils/validation.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllSuppliers);
router.get("/:id", validateIdParam("id"), requirePermission("inventory:read"), getSupplierById);
router.post("/", requirePermission("inventory:manage"), requireBody(), createSupplierHandler);
router.put("/:id", validateIdParam("id"), requirePermission("inventory:manage"), requireBody({ nonEmpty: true }), updateSupplierHandler);
router.delete("/:id", validateIdParam("id"), requirePermission("inventory:manage"), deleteSupplierHandler);

export default router;
