import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const PROJECT_SORT_FIELDS = Object.freeze({
  created_at: "p.created_at",
  name: "p.name",
  project_code: "p.project_code",
  start_date: "p.start_date",
  planned_end_date: "p.planned_end_date",
  budget_estimate: "p.budget_estimate",
  status: "p.status",
});

const PROJECT_SELECT = `
  SELECT p.id, p.company_id, p.department_id, d.name AS department_name, p.project_code, p.name,
         p.description, p.site_location, p.client_name, p.manager_id,
         m.full_name AS manager_name, p.start_date, p.planned_end_date,
         p.actual_end_date, p.budget_estimate, p.status, p.created_at, p.updated_at
  FROM projects p
  LEFT JOIN departments d ON d.id = p.department_id
  LEFT JOIN employees m ON m.id = p.manager_id
`;

export async function findAllProjects({
  companyId,
  departmentId,
  status,
  managerId,
  search,
  assignedEmployeeId,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "p.created_at",
  sortOrder = "DESC",
} = {}) {
  const conditions = [];
  const params = [];

  if (companyId) {
    conditions.push(
      `(p.company_id = ? OR EXISTS (
        SELECT 1 FROM company_memberships cm
        WHERE cm.company_id = ? AND cm.project_id = p.id AND cm.status = 'ACTIVE'
      ))`,
    );
    params.push(companyId, companyId);
  }

  if (departmentId) {
    conditions.push("p.department_id = ?");
    params.push(departmentId);
  }
  if (status) {
    conditions.push("p.status = ?");
    params.push(status);
  }
  if (managerId) {
    conditions.push("p.manager_id = ?");
    params.push(managerId);
  }
  if (assignedEmployeeId) {
    conditions.push(
      `(p.manager_id = ? OR EXISTS (
        SELECT 1 FROM project_assignments pa
        WHERE pa.project_id = p.id AND pa.employee_id = ? AND pa.is_active = TRUE
      ))`,
    );
    params.push(assignedEmployeeId, assignedEmployeeId);
  }
  if (search) {
    conditions.push(
      "(p.name LIKE ? OR p.project_code LIKE ? OR p.client_name LIKE ? OR p.site_location LIKE ?)",
    );
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "p.created_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total FROM projects p ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `${PROJECT_SELECT}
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

export async function findProjectById(id) {
  const [rows] = await db.query(`${PROJECT_SELECT} WHERE p.id = ?`, [id]);
  return rows[0] || null;
}

export async function findProjectByIdForCompany(id, companyId, conn = db) {
  if (!companyId) {
    throw new Error("companyId is required for findProjectByIdForCompany");
  }
  const [rows] = await conn.query(
    `${PROJECT_SELECT}
     WHERE p.id = ?
       AND (
         p.company_id = ?
         OR EXISTS (
           SELECT 1 FROM company_memberships cm
           WHERE cm.company_id = ? AND cm.project_id = p.id AND cm.status = 'ACTIVE'
         )
       )`,
    [id, companyId, companyId],
  );
  return rows[0] || null;
}

export async function createProject(data) {
  const {
    company_id = null,
    department_id = null,
    project_code,
    name,
    description = null,
    site_location = null,
    client_name = null,
    manager_id = null,
    start_date = null,
    planned_end_date = null,
    actual_end_date = null,
    budget_estimate = 0.0,
    status = "planned",
  } = data;

  const [result] = await db.query(
    `INSERT INTO projects (
       company_id, department_id, project_code, name, description, site_location,
       client_name, manager_id, start_date, planned_end_date, actual_end_date,
       budget_estimate, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      company_id,
      department_id,
      project_code,
      name,
      description,
      site_location,
      client_name,
      manager_id,
      start_date,
      planned_end_date,
      actual_end_date,
      budget_estimate,
      status,
    ],
  );
  return findProjectById(result.insertId);
}

export async function updateProject(id, data) {
  const allowedFields = [
    "department_id",
    "project_code",
    "name",
    "description",
    "site_location",
    "client_name",
    "manager_id",
    "start_date",
    "planned_end_date",
    "actual_end_date",
    "budget_estimate",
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

  if (fields.length === 0) return findProjectById(id);

  values.push(id);
  await db.query(`UPDATE projects SET ${fields.join(", ")} WHERE id = ?`, values);
  return findProjectById(id);
}

export async function deleteProject(id) {
  const [result] = await db.query(`DELETE FROM projects WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
