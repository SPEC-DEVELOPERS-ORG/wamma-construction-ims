import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const EMPLOYEE_SORT_FIELDS = Object.freeze({
  created_at: "e.created_at",
  full_name: "e.full_name",
  employee_code: "e.employee_code",
  hire_date: "e.hire_date",
  status: "e.status",
});

const EMPLOYEE_SELECT = `
  SELECT e.id, e.department_id, d.name AS department_name, e.employee_code,
         e.full_name, e.email, e.position, e.phone, e.hire_date, e.status,
         e.created_at, e.updated_at
  FROM employees e
  LEFT JOIN departments d ON d.id = e.department_id
`;

export async function findAllEmployees({
  departmentId,
  status,
  search,
  email,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "e.created_at",
  sortOrder = "DESC",
} = {}) {
  const conditions = [];
  const params = [];

  if (departmentId) {
    conditions.push("e.department_id = ?");
    params.push(departmentId);
  }
  if (status) {
    conditions.push("e.status = ?");
    params.push(status);
  }
  if (email) {
    conditions.push("LOWER(e.email) = LOWER(?)");
    params.push(email);
  }
  if (search) {
    conditions.push(
      "(e.full_name LIKE ? OR e.employee_code LIKE ? OR e.email LIKE ? OR e.position LIKE ?)",
    );
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "e.created_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total FROM employees e ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `${EMPLOYEE_SELECT}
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

export async function findEmployeeById(id) {
  const [rows] = await db.query(`${EMPLOYEE_SELECT} WHERE e.id = ?`, [id]);
  return rows[0] || null;
}

export async function findEmployeeByEmail(email) {
  if (!email) return null;
  const [rows] = await db.query(
    `${EMPLOYEE_SELECT} WHERE LOWER(e.email) = LOWER(?) LIMIT 1`,
    [email.trim()],
  );
  return rows[0] || null;
}

export async function createEmployee(data) {
  const {
    department_id = null,
    employee_code,
    full_name,
    email,
    position,
    phone = null,
    hire_date,
    status = "active",
  } = data;

  const [result] = await db.query(
    `INSERT INTO employees (department_id, employee_code, full_name, email, position, phone, hire_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [department_id, employee_code, full_name, email, position, phone, hire_date, status],
  );
  return findEmployeeById(result.insertId);
}

export async function updateEmployee(id, data) {
  const allowedFields = [
    "department_id",
    "employee_code",
    "full_name",
    "email",
    "position",
    "phone",
    "hire_date",
    "status",
  ];
  const fields = [];
  const values = [];

  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return findEmployeeById(id);

  values.push(id);
  await db.query(`UPDATE employees SET ${fields.join(", ")} WHERE id = ?`, values);
  return findEmployeeById(id);
}

export async function deleteEmployee(id) {
  const [result] = await db.query(`DELETE FROM employees WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
