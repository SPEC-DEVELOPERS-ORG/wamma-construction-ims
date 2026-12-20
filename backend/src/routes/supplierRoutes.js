import { Router } from "express";
import {
  getAllSuppliers,
  getSupplierById,
  createSupplierHandler,
  updateSupplierHandler,
  deleteSupplierHandler
} from "../controllers/supplierController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllSuppliers);
router.get("/:id", requirePermission("inventory:read"), getSupplierById);
router.post("/", requirePermission("inventory:manage"), createSupplierHandler);
router.put("/:id", requirePermission("inventory:manage"), updateSupplierHandler);
router.delete("/:id", requirePermission("inventory:manage"), deleteSupplierHandler);

export default router;
