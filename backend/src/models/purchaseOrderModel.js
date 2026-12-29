import db from "../config/database.js";

export async function findAllPurchaseOrders({ companyId, status, supplierId, limit = 50, offset = 0 } = {}) {
  const conditions = ["po.company_id = ?"];
  const params = [companyId];

  if (status) {
    conditions.push("po.status = ?");
    params.push(status);
  }
  if (supplierId) {
    conditions.push("po.supplier_id = ?");
    params.push(supplierId);
  }

  params.push(limit, offset);
  const where = `WHERE ${conditions.join(" AND ")}`;
  const [rows] = await db.query(
    `SELECT po.id, po.company_id, po.request_id, po.supplier_id, s.name AS supplier_name,
            po.created_by, DATE_FORMAT(po.order_date, '%Y-%m-%d') AS order_date,
            po.status, po.total_amount, po.notes, po.created_at, po.updated_at
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id AND s.company_id = po.company_id
     ${where}
     ORDER BY po.created_at DESC, po.id DESC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findPurchaseOrderById(id, companyId, conn = db) {
  const [orders] = await conn.query(
    `SELECT po.id, po.company_id, po.request_id, po.supplier_id, s.name AS supplier_name,
            po.created_by, DATE_FORMAT(po.order_date, '%Y-%m-%d') AS order_date,
            po.status, po.total_amount, po.notes, po.created_at, po.updated_at
     FROM purchase_orders po
     INNER JOIN suppliers s ON s.id = po.supplier_id AND s.company_id = po.company_id
     WHERE po.id = ? AND po.company_id = ?`,
    [id, companyId]
  );
  const order = orders[0];
  if (!order) return null;

  const [items] = await conn.query(
    `SELECT pi.id, pi.purchase_order_id, pi.material_id, m.name AS material_name,
            m.sku, m.unit, pi.quantity, pi.unit_price
     FROM po_items pi
     INNER JOIN materials m ON m.id = pi.material_id AND m.company_id = ?
     WHERE pi.purchase_order_id = ?`,
    [companyId, id]
  );
  order.items = items;
  return order;
}
