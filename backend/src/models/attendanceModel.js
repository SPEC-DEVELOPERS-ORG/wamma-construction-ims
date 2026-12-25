import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const ATTENDANCE_SORT_FIELDS = Object.freeze({
  work_date: "a.work_date",
  created_at: "a.created_at",
  status: "a.status",
  hours_worked: "a.hours_worked",
});

const ATTENDANCE_SELECT = `
  SELECT a.id, a.user_id, u.full_name AS user_name, u.email AS user_email,
         a.project_id, p.name AS project_name, p.project_code,
         a.work_date, a.status, a.hours_worked, a.notes, a.created_at
  FROM attendance a
  INNER JOIN users u ON u.id = a.user_id
  INNER JOIN projects p ON p.id = a.project_id
`;

export async function findAllAttendance({
  projectId,
  userId,
  status,
  fromDate,
  toDate,
  search,
  scopedUserId,
  scopedManagerOrUser,
  page = 1,
  limit = 20,
  offset = 0,
  sortColumn = "a.work_date",
  sortOrder = "DESC",
} = {}) {
  const conditions = [];
  const params = [];

  if (projectId) {
    conditions.push("a.project_id = ?");
    params.push(projectId);
  }
  if (userId) {
    conditions.push("a.user_id = ?");
    params.push(userId);
  }
  if (status) {
    conditions.push("a.status = ?");
    params.push(status);
  }
  if (fromDate) {
    conditions.push("a.work_date >= ?");
    params.push(fromDate);
  }
  if (toDate) {
    conditions.push("a.work_date <= ?");
    params.push(toDate);
  }
  if (search) {
    conditions.push("(u.full_name LIKE ? OR u.email LIKE ? OR p.name LIKE ? OR a.notes LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }
  if (scopedUserId) {
    conditions.push("a.user_id = ?");
    params.push(scopedUserId);
  }
  if (scopedManagerOrUser) {
    if (scopedManagerOrUser.managerEmployeeId) {
      conditions.push("(p.manager_id = ? OR a.user_id = ?)");
      params.push(
        scopedManagerOrUser.managerEmployeeId,
        scopedManagerOrUser.userId,
      );
    } else {
      conditions.push("a.user_id = ?");
      params.push(scopedManagerOrUser.userId);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "a.work_date";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS total
     FROM attendance a
     INNER JOIN users u ON u.id = a.user_id
     INNER JOIN projects p ON p.id = a.project_id
     ${whereClause}`,
    params,
  );

  const [rows] = await db.query(
    `${ATTENDANCE_SELECT}
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}, a.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findAttendanceById(id) {
  const [rows] = await db.query(`${ATTENDANCE_SELECT} WHERE a.id = ?`, [id]);
  return rows[0] || null;
}

export async function createAttendance({
  user_id,
  project_id,
  work_date,
  status = "present",
  hours_worked = 0,
  notes = null,
}) {
  const [result] = await db.query(
    `INSERT INTO attendance (user_id, project_id, work_date, status, hours_worked, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [user_id, project_id, work_date, status, hours_worked, notes],
  );
  return findAttendanceById(result.insertId);
}

export async function updateAttendance(id, data) {
  const allowedFields = ["work_date", "status", "hours_worked", "notes"];
  const fields = [];
  const values = [];

  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(data[key]);
    }
  }

  if (fields.length === 0) return findAttendanceById(id);

  values.push(id);
  await db.query(`UPDATE attendance SET ${fields.join(", ")} WHERE id = ?`, values);
  return findAttendanceById(id);
}

export async function deleteAttendance(id) {
  const [result] = await db.query(`DELETE FROM attendance WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}
