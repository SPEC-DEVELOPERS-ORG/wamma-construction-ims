import { findAllPurchaseOrders, findPurchaseOrderById } from "../models/purchaseOrderModel.js";
import { findSupplierById } from "../models/supplierModel.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";

const VALID_PO_STATUSES = new Set(["created", "confirmed", "delivered", "cancelled"]);
const ALLOWED_TRANSITIONS = {
  created: new Set(["confirmed", "cancelled"]),
  confirmed: new Set(["delivered", "cancelled"]),
  delivered: new Set(),
  cancelled: new Set()
};

export async function listPurchaseOrders(filters) {
  return findAllPurchaseOrders(filters);
}

export async function getPurchaseOrder(id, companyId) {
  const po = await findPurchaseOrderById(id, companyId);
  if (!po) throw httpError(404, "Purchase order not found");
  return po;
}

export async function createPurchaseOrder(payload, { companyId, userId }) {
  const { request_id = null, supplier_id, order_date = null, notes = null } = payload;
  let { items } = payload;

  if (!supplier_id) throw httpError(400, "supplier_id is required");

  const supplier = await findSupplierById(supplier_id, companyId);
  if (!supplier) throw httpError(404, "Supplier not found");

  return withTransaction(async (conn) => {
    if (request_id) {
      const [reqRows] = await conn.query(
        `SELECT id, status FROM material_requests WHERE id = ? AND company_id = ? FOR UPDATE`,
        [request_id, companyId]
      );
      if (!reqRows[0]) throw httpError(404, "Material request not found for this company");
      if (reqRows[0].status !== "approved") {
        throw httpError(400, "Purchase order can only be created from an approved material request");
      }
      // Derive items from the approved request, preserving reviewer quantities and allowing split POs.
      const [reqItems] = await conn.query(
        `SELECT mri.material_id,
                COALESCE(mri.quantity_approved, mri.quantity_requested) AS quantity,
                COALESCE(m.unit_cost, 0) AS unit_price
         FROM material_request_items mri
         INNER JOIN materials m ON m.id = mri.material_id AND m.company_id = ?
         WHERE mri.request_id = ?`,
        [companyId, request_id]
      );
      const [orderedRows] = await conn.query(
        `SELECT poi.material_id, SUM(poi.quantity) AS ordered_qty
         FROM po_items poi
         INNER JOIN purchase_orders po ON po.id = poi.purchase_order_id
         WHERE po.company_id = ? AND po.request_id = ? AND po.status <> 'cancelled'
         GROUP BY poi.material_id`,
        [companyId, request_id]
      );
      const orderedByMaterial = new Map(
        orderedRows.map((r) => [Number(r.material_id), Number(r.ordered_qty)])
      );
      const suppliedByMaterial = new Map(
        (Array.isArray(payload.items) ? payload.items : [])
          .filter((it) => it && it.material_id !== undefined)
          .map((it) => [Number(it.material_id), it])
      );
      items = reqItems
        .map((it) => {
          const materialId = Number(it.material_id);
          const approvedQty = Number(it.quantity);
          const alreadyOrdered = Number(orderedByMaterial.get(materialId) || 0);
          const remaining = Math.max(0, approvedQty - alreadyOrdered);
          const supplied = suppliedByMaterial.get(materialId);
          const suppliedQty = Number(supplied?.quantity);
          const quantity = Number.isFinite(suppliedQty) && suppliedQty > 0 ? suppliedQty : remaining;
          if (quantity > remaining + 1e-9) {
            throw httpError(400, `Quantity for material ${materialId} exceeds remaining approved quantity (${remaining})`);
          }
          const suppliedPrice = Number(supplied?.unit_price);
          const unitPrice = Number.isFinite(suppliedPrice) && suppliedPrice >= 0
            ? suppliedPrice
            : Number(it.unit_price ?? 0);
          return { material_id: materialId, quantity, unit_price: unitPrice };
        })
        .filter((it) => it.quantity > 0);
      if (items.length === 0) {
        throw httpError(409, "All approved quantities for this request have already been ordered");
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw httpError(400, "items array is required and cannot be empty");
    }

    let totalAmount = 0;
    for (const item of items) {
      const qty = Number(item.quantity);
      const price = Number(item.unit_price ?? 0);
      if (!item.material_id || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
        throw httpError(400, "Each PO item requires valid material_id, positive quantity, and non-negative unit_price");
      }
      const [matRows] = await conn.query(
        `SELECT id FROM materials WHERE id = ? AND company_id = ?`,
        [item.material_id, companyId]
      );
      if (!matRows[0]) {
        throw httpError(404, `Material ${item.material_id} not found for this company`);
      }
      totalAmount += qty * price;
    }

    const [poResult] = await conn.query(
      `INSERT INTO purchase_orders (company_id, request_id, supplier_id, created_by, order_date, status, total_amount, notes)
       VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_DATE), 'created', ?, ?)`,
      [companyId, request_id, supplier_id, userId, order_date, totalAmount, notes]
    );
    const poId = poResult.insertId;

    for (const item of items) {
      await conn.query(
        `INSERT INTO po_items (purchase_order_id, material_id, quantity, unit_price) VALUES (?, ?, ?, ?)`,
        [poId, item.material_id, Number(item.quantity), Number(item.unit_price ?? 0)]
      );
    }

    return findPurchaseOrderById(poId, companyId, conn);
  });
}

export async function updatePurchaseOrderStatus(id, payload, { companyId, userId }) {
  const status = payload?.status;
  if (!VALID_PO_STATUSES.has(status)) {
    throw httpError(400, "Invalid purchase order status");
  }

  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT id, status FROM purchase_orders WHERE id = ? AND company_id = ? FOR UPDATE`,
      [id, companyId]
    );
    const po = rows[0];
    if (!po) throw httpError(404, "Purchase order not found");

    if (!ALLOWED_TRANSITIONS[po.status].has(status)) {
      throw httpError(400, `Cannot transition purchase order from '${po.status}' to '${status}'`);
    }

    await conn.query(
      `UPDATE purchase_orders SET status = ? WHERE id = ? AND company_id = ?`,
      [status, id, companyId]
    );

    if (status === "delivered") {
      const [items] = await conn.query(
        `SELECT material_id, quantity FROM po_items WHERE purchase_order_id = ?`,
        [id]
      );
      for (const item of items) {
        await conn.query(
          `UPDATE materials SET quantity_in_stock = quantity_in_stock + ? WHERE id = ? AND company_id = ?`,
          [item.quantity, item.material_id, companyId]
        );
        const [[matRow]] = await conn.query(
          `SELECT quantity_in_stock FROM materials WHERE id = ? AND company_id = ?`,
          [item.material_id, companyId]
        );
        await conn.query(
          `INSERT INTO stock_movements (company_id, material_id, movement_type, quantity, resulting_quantity, reference, notes, performed_by)
           VALUES (?, ?, 'in', ?, ?, ?, 'Delivered from purchase order', ?)`,
          [companyId, item.material_id, item.quantity, matRow?.quantity_in_stock ?? null, `PO-${id}`, userId]
        );
      }
    }

    return findPurchaseOrderById(id, companyId, conn);
  });
}
