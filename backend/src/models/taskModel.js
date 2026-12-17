import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const TASK_SORT_FIELDS = Object.freeze({
  created_at: "t.created_at",
  due_date: "t.due_date",
  priority: "t.priority",
  status: "t.status",
  title: "t.title",
});

const TASK_SELECT = `
  SELECT t.id, t.project_id, p.name AS project_name, p.project_code,
         t.milestone_id, m.title AS milestone_title,
         t.assigned_to, u.full_name AS assigned_to_name, u.email AS assigned_to_email,
         t.title, t.description, t.priority, t.status, t.due_date,
         t.created_at, t.updated_at
  FROM tasks t
  INNER JOIN projects p ON p.id = t.project_id
  LEFT JOIN project_milestones m ON m.id = t.milestone_id
  LEFT JOIN users u ON u.id = t.assigned_to
`;

export async function findAllTasks({
  projectId,
  milestoneId,
  assignedTo,
  priority,
  status,
  dueBefore,
  dueAfter,
  search,
  scopedUserId,
  scopedManagerEmployeeId,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "t.created_at",
  sortOrder = "DESC",
} = {}) {
  const conditions = [];
  const params = [];

  if (projectId) {
    conditions.push("t.project_id = ?");
    params.push(projectId);
  }
  if (milestoneId) {
    conditions.push("t.milestone_id = ?");
    params.push(milestoneId);
  }
  if (assignedTo) {
    conditions.push("t.assigned_to = ?");
    params.push(assignedTo);
  }
  if (priority) {
    conditions.push("t.priority = ?");
    params.push(priority);
  }
  if (status) {
    conditions.push("t.status = ?");
    params.push(status);
  }
  if (dueBefore) {
    conditions.push("t.due_date <= ?");
    params.push(dueBefore);
  }
  if (dueAfter) {
    conditions.push("t.due_date >= ?");
    params.push(dueAfter);
  }
  if (scopedUserId) {
    conditions.push("t.assigned_to = ?");
    params.push(scopedUserId);
  }
  if (scopedManagerEmployeeId) {
    conditions.push("p.manager_id = ?");
    params.push(scopedManagerEmployeeId);
  }
  if (search) {
    conditions.push("(t.title LIKE ? OR t.description LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "t.created_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total
     FROM tasks t
     INNER JOIN projects p ON p.id = t.project_id
     ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `${TASK_SELECT}
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}, t.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findTaskById(id) {
  const [rows] = await db.query(`${TASK_SELECT} WHERE t.id = ?`, [id]);
  return rows[0] || null;
}

export async function createTask({
  project_id,
  milestone_id = null,
  assigned_to = null,
  title,
  description = null,
  priority = "medium",
  status = "todo",
  due_date = null,
}) {
  const [result] = await db.query(
    `INSERT INTO tasks (project_id, milestone_id, assigned_to, title, description, priority, status, due_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [project_id, milestone_id, assigned_to, title, description, priority, status, due_date],
  );
  return findTaskById(result.insertId);
}

export async function updateTask(id, data) {
  const allowedFields = [
    "milestone_id",
    "assigned_to",
    "title",
    "description",
    "priority",
    "status",
    "due_date",
  ];
  const fields = [];
  const values = [];

  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return findTaskById(id);

  values.push(id);
  await db.query(`UPDATE tasks SET ${fields.join(", ")} WHERE id = ?`, values);
  return findTaskById(id);
}

export async function deleteTask(id) {
  const [result] = await db.query(`DELETE FROM tasks WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
