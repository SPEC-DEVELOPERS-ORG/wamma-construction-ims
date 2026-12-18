import db from "../config/database.js";

export async function findAllPurchaseOrders({ status, supplierId } = {}) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push("po.status = ?");
    params.push(status);
  }
  if (supplierId) {
    conditions.push("po.supplier_id = ?");
    params.push(supplierId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const [rows] = await db.query(
    `SELECT po.id, po.request_id, po.supplier_id, s.name AS supplier_name,
            po.created_by, po.order_date, po.status, po.total_amount, po.notes,
            po.created_at, po.updated_at
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     ${where}
     ORDER BY po.created_at DESC`,
    params
  );
  return rows;
}

export async function findPurchaseOrderById(id, conn = db) {
  const [orders] = await conn.query(
    `SELECT po.id, po.request_id, po.supplier_id, s.name AS supplier_name,
            po.created_by, po.order_date, po.status, po.total_amount, po.notes,
            po.created_at, po.updated_at
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id
     WHERE po.id = ?`,
    [id]
  );
  const order = orders[0];
  if (!order) return null;

  const [items] = await conn.query(
    `SELECT pi.id, pi.purchase_order_id, pi.material_id, m.name AS material_name,
            m.sku, m.unit, pi.quantity, pi.unit_price
     FROM po_items pi
     INNER JOIN materials m ON m.id = pi.material_id
     WHERE pi.purchase_order_id = ?`,
    [id]
  );
  order.items = items;
  return order;
}
