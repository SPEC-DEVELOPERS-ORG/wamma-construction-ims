import db from "../config/database.js";

export async function findAllSuppliers({ search, limit = 50, offset = 0 } = {}) {
  const params = [];
  let where = "";
  if (search) {
    where = "WHERE name LIKE ? OR contact_person LIKE ? OR email LIKE ?";
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  params.push(limit, offset);
  const [rows] = await db.query(
    `SELECT id, name, contact_person, email, phone, address, created_at
     FROM suppliers ${where} ORDER BY name ASC LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findSupplierById(id) {
  const [rows] = await db.query(
    `SELECT id, name, contact_person, email, phone, address, created_at
     FROM suppliers WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

export async function createSupplier({ name, contact_person = null, email = null, phone = null, address = null }) {
  const [result] = await db.query(
    `INSERT INTO suppliers (name, contact_person, email, phone, address) VALUES (?, ?, ?, ?, ?)`,
    [name, contact_person, email, phone, address]
  );
  return findSupplierById(result.insertId);
}

export async function updateSupplier(id, data) {
  const allowed = ["name", "contact_person", "email", "phone", "address"];
  const fields = [];
  const values = [];
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }
  if (fields.length === 0) return findSupplierById(id);
  values.push(id);
  await db.query(`UPDATE suppliers SET ${fields.join(", ")} WHERE id = ?`, values);
  return findSupplierById(id);
}

export async function deleteSupplier(id) {
  const [result] = await db.query(`DELETE FROM suppliers WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
