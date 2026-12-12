import db from "../config/database.js";

export async function findAssignmentsByProject(projectId, { activeOnly = true } = {}) {
  const activeClause = activeOnly ? "AND pa.is_active = TRUE" : "";
  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            e.employee_code, e.full_name, e.email, e.position, e.status AS employee_status
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
     WHERE pa.project_id = ? ${activeClause}
     ORDER BY pa.assigned_at DESC`,
    [projectId]
  );
  return rows;
}

export async function findAssignmentsByEmployee(employeeId, { activeOnly = true } = {}) {
  const activeClause = activeOnly ? "AND pa.is_active = TRUE" : "";
  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            p.project_code, p.name AS project_name, p.status AS project_status, p.site_location
     FROM project_assignments pa
     INNER JOIN projects p ON p.id = pa.project_id
     WHERE pa.employee_id = ? ${activeClause}
     ORDER BY pa.assigned_at DESC`,
    [employeeId]
  );
  return rows;
}

export async function assignEmployeeToProject({ project_id, employee_id, project_role = "member" }) {
  await db.query(
    `INSERT INTO project_assignments (project_id, employee_id, project_role, is_active, removed_at)
     VALUES (?, ?, ?, TRUE, NULL)
     ON DUPLICATE KEY UPDATE
       project_role = VALUES(project_role),
       is_active = TRUE,
       removed_at = NULL,
       assigned_at = CURRENT_TIMESTAMP`,
    [project_id, employee_id, project_role]
  );

  const [rows] = await db.query(
    `SELECT pa.id, pa.project_id, pa.employee_id, pa.project_role,
            pa.assigned_at, pa.removed_at, pa.is_active,
            e.employee_code, e.full_name, e.email, e.position
     FROM project_assignments pa
     INNER JOIN employees e ON e.id = pa.employee_id
     WHERE pa.project_id = ? AND pa.employee_id = ?`,
    [project_id, employee_id]
  );
  return rows[0] || null;
}

export async function removeEmployeeFromProject(projectId, employeeId) {
  const [result] = await db.query(
    `UPDATE project_assignments
     SET is_active = FALSE, removed_at = CURRENT_TIMESTAMP
     WHERE project_id = ? AND employee_id = ? AND is_active = TRUE`,
    [projectId, employeeId]
  );
  return result.affectedRows > 0;
}
