import { Router } from "express";
import {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrderHandler,
  updatePurchaseOrderStatusHandler
} from "../controllers/purchaseOrderController.js";

const router = Router();

router.get("/", getAllPurchaseOrders);
router.get("/:id", getPurchaseOrderById);
router.post("/", createPurchaseOrderHandler);
router.patch("/:id/status", updatePurchaseOrderStatusHandler);

export default router;
