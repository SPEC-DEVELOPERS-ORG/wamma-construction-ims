import db from "../config/database.js";

export async function findAllDepartments() {
  const [rows] = await db.query(
    `SELECT id, name, description, created_at, updated_at
     FROM departments
     ORDER BY name ASC`
  );
  return rows;
}

export async function findDepartmentById(id) {
  const [rows] = await db.query(
    `SELECT id, name, description, created_at, updated_at
     FROM departments
     WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

export async function createDepartment({ name, description = null }) {
  const [result] = await db.query(
    `INSERT INTO departments (name, description) VALUES (?, ?)`,
    [name, description]
  );
  return findDepartmentById(result.insertId);
}

export async function updateDepartment(id, { name, description }) {
  const fields = [];
  const values = [];

  if (name !== undefined) {
    fields.push("name = ?");
    values.push(name);
  }
  if (description !== undefined) {
    fields.push("description = ?");
    values.push(description);
  }

  if (fields.length === 0) return findDepartmentById(id);

  values.push(id);
  await db.query(`UPDATE departments SET ${fields.join(", ")} WHERE id = ?`, values);
  return findDepartmentById(id);
}

export async function deleteDepartment(id) {
  const [result] = await db.query(`DELETE FROM departments WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
