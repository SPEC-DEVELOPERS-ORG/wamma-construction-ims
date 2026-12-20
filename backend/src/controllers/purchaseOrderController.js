import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrderStatus
} from "../services/purchaseOrderService.js";
import { parsePagination } from "../utils/pagination.js";

export async function getAllPurchaseOrders(req, res) {
  const { status, supplierId } = req.query;
  const pagination = parsePagination(req.query);
  const orders = await listPurchaseOrders({
    companyId: req.user.companyId,
    status,
    supplierId: supplierId ? Number(supplierId) : undefined,
    ...pagination
  });
  res.json({ success: true, data: orders });
}

export async function getPurchaseOrderById(req, res) {
  const order = await getPurchaseOrder(Number(req.params.id), req.user.companyId);
  res.json({ success: true, data: order });
}

export async function createPurchaseOrderHandler(req, res) {
  const order = await createPurchaseOrder(req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.status(201).json({ success: true, data: order });
}

export async function updatePurchaseOrderStatusHandler(req, res) {
  const order = await updatePurchaseOrderStatus(Number(req.params.id), req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.json({ success: true, data: order });
}
