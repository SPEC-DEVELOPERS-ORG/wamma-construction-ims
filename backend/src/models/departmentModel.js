import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const DEPARTMENT_SORT_FIELDS = Object.freeze({
  name: "name",
  created_at: "created_at",
  updated_at: "updated_at",
});

export async function findAllDepartments({
  search,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "name",
  sortOrder = "ASC",
} = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(name LIKE ? OR description LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "name";
  const orderDir = sortOrder === "DESC" ? "DESC" : "ASC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total FROM departments ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `SELECT id, name, description, created_at, updated_at
     FROM departments
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findDepartmentById(id) {
  const [rows] = await db.query(
    `SELECT id, name, description, created_at, updated_at
     FROM departments
     WHERE id = ?`,
    [id],
  );
  return rows[0] || null;
}

export async function createDepartment({ name, description = null }) {
  const [result] = await db.query(
    `INSERT INTO departments (name, description) VALUES (?, ?)`,
    [name, description],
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
