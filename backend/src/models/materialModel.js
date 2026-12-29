import db from "../config/database.js";

export async function findAllMaterials({ companyId, category, supplierId, search, lowStockOnly = false, limit = 50, offset = 0 } = {}) {
  const conditions = ["m.company_id = ?"];
  const params = [companyId];

  if (category) {
    conditions.push("m.category = ?");
    params.push(category);
  }
  if (supplierId) {
    conditions.push("m.supplier_id = ?");
    params.push(supplierId);
  }
  if (lowStockOnly) {
    conditions.push("m.quantity_in_stock <= m.reorder_level");
  }
  if (search) {
    conditions.push("(m.name LIKE ? OR m.sku LIKE ? OR m.category LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  params.push(limit, offset);
  const where = `WHERE ${conditions.join(" AND ")}`;
  const [rows] = await db.query(
    `SELECT m.id, m.company_id, m.sku, m.name, m.category, m.unit, m.quantity_in_stock,
            m.reorder_level, m.unit_cost, m.supplier_id, s.name AS supplier_name,
            m.created_at, m.updated_at
     FROM materials m
     LEFT JOIN suppliers s ON s.id = m.supplier_id AND s.company_id = m.company_id
     ${where}
     ORDER BY m.name ASC, m.id ASC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findMaterialById(id, companyId, conn = db) {
  const [rows] = await conn.query(
    `SELECT m.id, m.company_id, m.sku, m.name, m.category, m.unit, m.quantity_in_stock,
            m.reorder_level, m.unit_cost, m.supplier_id, s.name AS supplier_name,
            m.created_at, m.updated_at
     FROM materials m
     LEFT JOIN suppliers s ON s.id = m.supplier_id AND s.company_id = m.company_id
     WHERE m.id = ? AND m.company_id = ?`,
    [id, companyId]
  );
  return rows[0] || null;
}

export async function createMaterial(data) {
  const {
    company_id,
    sku,
    name,
    category,
    unit,
    quantity_in_stock = 0,
    reorder_level = 0,
    unit_cost = 0,
    supplier_id = null
  } = data;

  const [result] = await db.query(
    `INSERT INTO materials (company_id, sku, name, category, unit, quantity_in_stock, reorder_level, unit_cost, supplier_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [company_id, sku, name, category, unit, quantity_in_stock, reorder_level, unit_cost, supplier_id]
  );
  return findMaterialById(result.insertId, company_id);
}

export async function updateMaterial(id, companyId, data) {
  const allowed = ["sku", "name", "category", "unit", "reorder_level", "unit_cost", "supplier_id"];
  const fields = [];
  const values = [];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }
  if (fields.length === 0) return findMaterialById(id, companyId);
  values.push(id, companyId);
  await db.query(`UPDATE materials SET ${fields.join(", ")} WHERE id = ? AND company_id = ?`, values);
  return findMaterialById(id, companyId);
}

export async function deleteMaterial(id, companyId) {
  const [result] = await db.query(`DELETE FROM materials WHERE id = ? AND company_id = ?`, [id, companyId]);
  return result.affectedRows > 0;
}

export async function findStockMovementsByMaterial(materialId, companyId, { limit = 50, offset = 0 } = {}) {
  const [rows] = await db.query(
    `SELECT sm.id, sm.company_id, sm.material_id, sm.project_id, p.name AS project_name,
            sm.from_project_id, fp.name AS from_project_name,
            sm.to_project_id, tp.name AS to_project_name,
            sm.movement_type, sm.quantity, sm.resulting_quantity, sm.reference, sm.notes,
            sm.performed_by, sm.occurred_at
     FROM stock_movements sm
     LEFT JOIN projects p ON p.id = sm.project_id
     LEFT JOIN projects fp ON fp.id = sm.from_project_id
     LEFT JOIN projects tp ON tp.id = sm.to_project_id
     WHERE sm.material_id = ? AND sm.company_id = ?
     ORDER BY sm.occurred_at DESC, sm.id DESC
     LIMIT ? OFFSET ?`,
    [materialId, companyId, limit, offset]
  );
  return rows;
}
