import db from "../config/database.js";

export async function findAllProjects({ departmentId, status, managerId, search } = {}) {
  const conditions = [];
  const params = [];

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
  if (search) {
    conditions.push("(p.name LIKE ? OR p.project_code LIKE ? OR p.client_name LIKE ? OR p.site_location LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await db.query(
    `SELECT p.id, p.department_id, d.name AS department_name, p.project_code, p.name,
            p.description, p.site_location, p.client_name, p.manager_id,
            m.full_name AS manager_name, p.start_date, p.planned_end_date,
            p.actual_end_date, p.budget_estimate, p.status, p.created_at, p.updated_at
     FROM projects p
     LEFT JOIN departments d ON d.id = p.department_id
     LEFT JOIN employees m ON m.id = p.manager_id
     ${whereClause}
     ORDER BY p.created_at DESC`,
    params
  );
  return rows;
}

export async function findProjectById(id) {
  const [rows] = await db.query(
    `SELECT p.id, p.department_id, d.name AS department_name, p.project_code, p.name,
            p.description, p.site_location, p.client_name, p.manager_id,
            m.full_name AS manager_name, p.start_date, p.planned_end_date,
            p.actual_end_date, p.budget_estimate, p.status, p.created_at, p.updated_at
     FROM projects p
     LEFT JOIN departments d ON d.id = p.department_id
     LEFT JOIN employees m ON m.id = p.manager_id
     WHERE p.id = ?`,
    [id]
  );
  return rows[0] || null;
}

export async function createProject(data) {
  const {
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
    status = "planned"
  } = data;

  const [result] = await db.query(
    `INSERT INTO projects (
       department_id, project_code, name, description, site_location,
       client_name, manager_id, start_date, planned_end_date, actual_end_date,
       budget_estimate, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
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
      status
    ]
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
    "status"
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
