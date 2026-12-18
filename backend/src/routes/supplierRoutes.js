import { Router } from "express";
import {
  getAllSuppliers,
  getSupplierById,
  createSupplierHandler,
  updateSupplierHandler,
  deleteSupplierHandler
} from "../controllers/supplierController.js";

const router = Router();

router.get("/", getAllSuppliers);
router.get("/:id", getSupplierById);
router.post("/", createSupplierHandler);
router.put("/:id", updateSupplierHandler);
router.delete("/:id", deleteSupplierHandler);

export default router;
