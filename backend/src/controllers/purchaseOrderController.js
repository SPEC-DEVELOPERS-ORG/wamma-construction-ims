import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updatePurchaseOrderStatus
} from "../services/purchaseOrderService.js";

export async function getAllPurchaseOrders(req, res) {
  const { status, supplierId } = req.query;
  const orders = await listPurchaseOrders({
    status,
    supplierId: supplierId ? Number(supplierId) : undefined
  });
  res.json({ success: true, data: orders });
}

export async function getPurchaseOrderById(req, res) {
  const order = await getPurchaseOrder(Number(req.params.id));
  res.json({ success: true, data: order });
}

export async function createPurchaseOrderHandler(req, res) {
  const order = await createPurchaseOrder(req.body);
  res.status(201).json({ success: true, data: order });
}

export async function updatePurchaseOrderStatusHandler(req, res) {
  const order = await updatePurchaseOrderStatus(Number(req.params.id), req.body);
  res.json({ success: true, data: order });
}
