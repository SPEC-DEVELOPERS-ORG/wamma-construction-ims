import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const MILESTONE_SORT_FIELDS = Object.freeze({
  due_date: "m.due_date",
  progress_percent: "m.progress_percent",
  status: "m.status",
  created_at: "m.created_at",
});

const MILESTONE_SELECT = `
  SELECT m.id, m.project_id, p.name AS project_name, p.project_code,
         m.title, m.description, m.due_date, m.status, m.progress_percent,
         m.created_at, m.updated_at
  FROM project_milestones m
  INNER JOIN projects p ON p.id = m.project_id
`;

export async function findAllMilestones({
  projectId,
  status,
  dueBefore,
  dueAfter,
  search,
  assignedEmployeeId,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "m.due_date",
  sortOrder = "ASC",
} = {}) {
  const conditions = [];
  const params = [];

  if (projectId) {
    conditions.push("m.project_id = ?");
    params.push(projectId);
  }
  if (status) {
    conditions.push("m.status = ?");
    params.push(status);
  }
  if (dueBefore) {
    conditions.push("m.due_date <= ?");
    params.push(dueBefore);
  }
  if (dueAfter) {
    conditions.push("m.due_date >= ?");
    params.push(dueAfter);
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
    conditions.push("(m.title LIKE ? OR m.description LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "m.due_date";
  const orderDir = sortOrder === "DESC" ? "DESC" : "ASC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total
     FROM project_milestones m
     INNER JOIN projects p ON p.id = m.project_id
     ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `${MILESTONE_SELECT}
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}, m.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findMilestoneById(id) {
  const [rows] = await db.query(`${MILESTONE_SELECT} WHERE m.id = ?`, [id]);
  return rows[0] || null;
}

export async function createMilestone({
  project_id,
  title,
  description = null,
  due_date = null,
  status = "pending",
  progress_percent = 0,
}) {
  const [result] = await db.query(
    `INSERT INTO project_milestones (project_id, title, description, due_date, status, progress_percent)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [project_id, title, description, due_date, status, progress_percent],
  );
  return findMilestoneById(result.insertId);
}

export async function updateMilestone(id, data) {
  const allowedFields = [
    "title",
    "description",
    "due_date",
    "status",
    "progress_percent",
  ];
  const fields = [];
  const values = [];

  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return findMilestoneById(id);

  values.push(id);
  await db.query(
    `UPDATE project_milestones SET ${fields.join(", ")} WHERE id = ?`,
    values,
  );
  return findMilestoneById(id);
}

export async function deleteMilestone(id) {
  const [result] = await db.query(
    `DELETE FROM project_milestones WHERE id = ?`,
    [id],
  );
  return result.affectedRows > 0;
}
