import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const COMPANY_SORT_FIELDS = Object.freeze({
  created_at: "c.created_at",
  name: "c.name",
  code: "c.code",
  status: "c.status",
});

const COMPANY_SELECT = `
  SELECT
    c.id,
    c.name,
    c.code,
    c.status,
    c.created_by,
    u.full_name AS created_by_name,
    c.created_at,
    c.updated_at,
    (SELECT COUNT(*) FROM company_memberships cm
      WHERE cm.company_id = c.id AND cm.status = 'ACTIVE') AS active_members,
    (SELECT COUNT(*) FROM invitations i
      WHERE i.company_id = c.id AND i.status = 'PENDING'
        AND i.expires_at > UTC_TIMESTAMP()) AS pending_invitations
  FROM companies c
  LEFT JOIN users u ON u.id = c.created_by
`;

export async function findAllCompanies(
  {
    search,
    status,
    page = 1,
    limit = 20,
    offset = 0,
    sortColumn = "c.created_at",
    sortOrder = "DESC",
  } = {},
  executor = db,
) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push("c.status = ?");
    params.push(status);
  }
  if (search) {
    conditions.push("(c.name LIKE ? OR c.code LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "c.created_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await executor.query(
    `SELECT COUNT(*) AS total FROM companies c ${whereClause}`,
    params,
  );

  const [rows] = await executor.query(
    `${COMPANY_SELECT}
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}, c.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findCompanyByCode(code, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, name, code, status, created_by, created_at, updated_at
     FROM companies
     WHERE UPPER(code) = UPPER(?)
     LIMIT 1`,
    [code],
  );
  return rows[0] || null;
}

export async function findCompanyById(id, executor = db) {
  const [rows] = await executor.query(
    `${COMPANY_SELECT} WHERE c.id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function findCompanyStatusById(id, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, status FROM companies WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function lockCompanyById(id, executor = db) {
  const [rows] = await executor.execute(
    `SELECT id, status FROM companies WHERE id = ? FOR UPDATE`,
    [id],
  );
  return rows[0] || null;
}

export async function createCompany(
  { name, code, status = "PENDING", createdBy = null },
  executor = db,
) {
  const [result] = await executor.execute(
    `INSERT INTO companies (name, code, status, created_by)
     VALUES (?, ?, ?, ?)`,
    [name, code, status, createdBy],
  );
  return result.insertId;
}

export async function updateCompanyStatus(id, status, executor = db) {
  const [result] = await executor.execute(
    `UPDATE companies SET status = ? WHERE id = ?`,
    [status, id],
  );
  return result.affectedRows > 0;
}

export async function findActiveMembersByCompany(companyId, executor = db) {
  const [rows] = await executor.query(
    `SELECT
       cm.id,
       cm.user_id,
       cm.company_id,
       cm.role_id,
       r.name AS role_name,
       u.full_name,
       u.email,
       cm.status AS membership_status,
       cm.project_id,
       cm.created_at
     FROM company_memberships cm
     JOIN users u ON u.id = cm.user_id
     JOIN roles r ON r.id = cm.role_id
     WHERE cm.company_id = ? AND cm.status = 'ACTIVE'
     ORDER BY r.name, u.full_name`,
    [companyId],
  );
  return rows;
}
