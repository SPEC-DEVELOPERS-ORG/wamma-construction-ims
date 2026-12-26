import { Router } from "express";
import {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrderHandler,
  updatePurchaseOrderStatusHandler
} from "../controllers/purchaseOrderController.js";
import { protect, requireCompany, requirePermission } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, requireCompany);

router.get("/", requirePermission("inventory:read"), getAllPurchaseOrders);
router.get("/:id", requirePermission("inventory:read"), getPurchaseOrderById);
router.post("/", requirePermission("inventory:manage"), createPurchaseOrderHandler);
router.patch("/:id/status", requirePermission("inventory:manage"), updatePurchaseOrderStatusHandler);

export default router;
