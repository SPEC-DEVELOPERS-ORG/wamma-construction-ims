import db from "../config/database.js";

export async function findAllSuppliers({ companyId, search, limit = 50, offset = 0 } = {}) {
  const conditions = ["company_id = ?"];
  const params = [companyId];
  if (search) {
    conditions.push("(name LIKE ? OR contact_person LIKE ? OR email LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  params.push(limit, offset);
  const where = `WHERE ${conditions.join(" AND ")}`;
  const [rows] = await db.query(
    `SELECT id, company_id, name, contact_person, email, phone, address, created_at
     FROM suppliers ${where} ORDER BY name ASC, id ASC LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findSupplierById(id, companyId, conn = db) {
  const [rows] = await conn.query(
    `SELECT id, company_id, name, contact_person, email, phone, address, created_at
     FROM suppliers WHERE id = ? AND company_id = ?`,
    [id, companyId]
  );
  return rows[0] || null;
}

export async function createSupplier({ companyId, name, contact_person = null, email = null, phone = null, address = null }) {
  const [result] = await db.query(
    `INSERT INTO suppliers (company_id, name, contact_person, email, phone, address) VALUES (?, ?, ?, ?, ?, ?)`,
    [companyId, name, contact_person, email, phone, address]
  );
  return findSupplierById(result.insertId, companyId);
}

export async function updateSupplier(id, companyId, data) {
  const allowed = ["name", "contact_person", "email", "phone", "address"];
  const fields = [];
  const values = [];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }
  if (fields.length === 0) return findSupplierById(id, companyId);
  values.push(id, companyId);
  await db.query(`UPDATE suppliers SET ${fields.join(", ")} WHERE id = ? AND company_id = ?`, values);
  return findSupplierById(id, companyId);
}

export async function deleteSupplier(id, companyId) {
  const [result] = await db.query(`DELETE FROM suppliers WHERE id = ? AND company_id = ?`, [id, companyId]);
  return result.affectedRows > 0;
}
