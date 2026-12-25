import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const ASSIGNMENT_SORT_FIELDS = Object.freeze({
  assigned_at: "pa.assigned_at",
  project_role: "pa.project_role",
});

export async function findAssignmentsByProject(
  projectId,
  {
    activeOnly = true,
    projectRole,
    search,
    page = 1,
    limit = 20,
    offset = 0,
    sortColumn = "pa.assigned_at",
    sortOrder = "DESC",
  } = {},
) {
  const conditions = ["pa.project_id = ?"];
  const params = [projectId];

  if (activeOnly) {
    conditions.push("pa.is_active = TRUE");
  }
  if (projectRole) {
    conditions.push("pa.project_role = ?");
    params.push(projectRole);
  }
  if (search) {
    conditions.push("(e.full_name LIKE ? OR e.employee_code LIKE ? OR e.email LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
     ${whereClause}`,
    params,
  );

  const orderCol = sortColumn || "pa.assigned_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            e.employee_code, e.full_name, e.email, e.position, e.status AS employee_status
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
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

export async function findAssignmentsByEmployee(
  employeeId,
  {
    activeOnly = true,
    page = 1,
    limit = 20,
    offset = 0,
    sortColumn = "pa.assigned_at",
    sortOrder = "DESC",
  } = {},
) {
  const conditions = ["pa.employee_id = ?"];
  const params = [employeeId];

  if (activeOnly) {
    conditions.push("pa.is_active = TRUE");
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total
     FROM project_assignments pa
     ${whereClause}`,
    params,
  );

  const orderCol = sortColumn || "pa.assigned_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            p.project_code, p.name AS project_name, p.status AS project_status, p.site_location
     FROM project_assignments pa
     INNER JOIN projects p ON p.id = pa.project_id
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

export async function findActiveAssignment(projectId, employeeId) {
  const [rows] = await db.query(
    `SELECT id, project_id, employee_id, project_role, assigned_at, is_active
     FROM project_assignments
     WHERE project_id = ? AND employee_id = ? AND is_active = TRUE
     LIMIT 1`,
    [projectId, employeeId],
  );
  return rows[0] || null;
}

export async function assignEmployeeToProject({
  project_id,
  employee_id,
  project_role = "member",
}) {
  await db.query(
    `INSERT INTO project_assignments (project_id, employee_id, project_role, is_active, removed_at)
     VALUES (?, ?, ?, TRUE, NULL)
     ON DUPLICATE KEY UPDATE
       project_role = VALUES(project_role),
       is_active = TRUE,
       removed_at = NULL,
       assigned_at = CURRENT_TIMESTAMP`,
    [project_id, employee_id, project_role],
  );

  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            e.employee_code, e.full_name, e.email, e.position
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
     WHERE pa.project_id = ? AND pa.employee_id = ?`,
    [project_id, employee_id],
  );
  return rows[0] || null;
}

export async function updateAssignmentRole(projectId, employeeId, projectRole) {
  const [result] = await db.query(
    `UPDATE project_assignments
     SET project_role = ?
     WHERE project_id = ? AND employee_id = ? AND is_active = TRUE`,
    [projectRole, projectId, employeeId],
  );
  if (result.affectedRows === 0) return null;

  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            e.employee_code, e.full_name, e.email, e.position
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
     WHERE pa.project_id = ? AND pa.employee_id = ?`,
    [projectId, employeeId],
  );
  return rows[0] || null;
}

export async function removeEmployeeFromProject(projectId, employeeId) {
  const [result] = await db.query(
    `UPDATE project_assignments
     SET is_active = FALSE, removed_at = CURRENT_TIMESTAMP
     WHERE project_id = ? AND employee_id = ? AND is_active = TRUE`,
    [projectId, employeeId],
  );
  return result.affectedRows > 0;
}
