import db from "../config/database.js";
import { buildPaginationMeta } from "../utils/pagination.js";

export const INVITATION_SORT_FIELDS = Object.freeze({
  created_at: "i.created_at",
  expires_at: "i.expires_at",
  email: "i.email",
  status: "i.status",
});

const EFFECTIVE_STATUS_SQL =
  "CASE WHEN i.status = 'PENDING' AND i.expires_at <= UTC_TIMESTAMP() THEN 'EXPIRED' ELSE i.status END";

const INVITATION_SELECT = `
  SELECT
    i.id,
    i.company_id,
    c.name AS company_name,
    c.code AS company_code,
    i.email,
    i.role_id,
    r.name AS role_name,
    i.status,
    ${EFFECTIVE_STATUS_SQL} AS effective_status,
    i.invited_by,
    u.full_name AS invited_by_name,
    i.expires_at,
    i.accepted_at,
    i.created_at
  FROM invitations i
  JOIN companies c ON c.id = i.company_id
  JOIN roles r ON r.id = i.role_id
  LEFT JOIN users u ON u.id = i.invited_by
 `;

export async function findAllInvitations(
  {
    companyId,
    status,
    search,
    page = 1,
    limit = 20,
    offset = 0,
    sortColumn = "i.created_at",
    sortOrder = "DESC",
  } = {},
  executor = db,
) {
  const conditions = [];
  const params = [];

  if (companyId !== undefined && companyId !== null) {
    conditions.push("i.company_id = ?");
    params.push(companyId);
  }
  if (status === "PENDING") {
    conditions.push("i.status = 'PENDING' AND i.expires_at > UTC_TIMESTAMP()");
  } else if (status === "EXPIRED") {
    conditions.push(
      "(i.status = 'EXPIRED' OR (i.status = 'PENDING' AND i.expires_at <= UTC_TIMESTAMP()))",
    );
  } else if (status) {
    conditions.push("i.status = ?");
    params.push(status);
  }
  if (search) {
    conditions.push("(i.email LIKE ? OR c.name LIKE ? OR c.code LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderCol = sortColumn || "i.created_at";
  const orderDir = sortOrder === "ASC" ? "ASC" : "DESC";

  const [[countRow]] = await executor.query(
    `SELECT COUNT(*) AS total
     FROM invitations i
     JOIN companies c ON c.id = i.company_id
     ${whereClause}`,
    params,
  );

  const [rows] = await executor.query(
    `${INVITATION_SELECT}
     ${whereClause}
     ORDER BY ${orderCol} ${orderDir}, i.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)],
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRow.total, page, limit),
  };
}

export async function findInvitationById(id, executor = db) {
  const [rows] = await executor.query(
    `${INVITATION_SELECT} WHERE i.id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

export async function findPendingInvitationByCompanyAndEmail(
  companyId,
  email,
  executor = db,
) {
  const [rows] = await executor.query(
    `SELECT i.id, i.status, i.expires_at
     FROM invitations i
     WHERE i.company_id = ? AND i.email = ? AND i.status = 'PENDING'
     ORDER BY i.created_at DESC
     LIMIT 1`,
    [companyId, email],
  );
  return rows[0] || null;
}

export async function findActiveMembershipByCompanyAndEmail(
  companyId,
  email,
  executor = db,
) {
  const [rows] = await executor.query(
    `SELECT cm.id, cm.user_id, cm.status
     FROM company_memberships cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.company_id = ? AND u.email = ? AND cm.status = 'ACTIVE'
     LIMIT 1`,
    [companyId, email],
  );
  return rows[0] || null;
}

export async function createInvitation(
  { companyId, email, roleId, tokenHash, expiresAt, invitedBy = null },
  executor = db,
) {
  const [result] = await executor.execute(
    `INSERT INTO invitations
       (company_id, email, role_id, token_hash, status, invited_by, expires_at)
     VALUES (?, ?, ?, ?, 'PENDING', ?, ?)`,
    [companyId, email, roleId, tokenHash, invitedBy, expiresAt],
  );
  return result.insertId;
}

export async function revokeInvitation(id, executor = db) {
  const [result] = await executor.execute(
    `UPDATE invitations SET status = 'REVOKED'
     WHERE id = ? AND status = 'PENDING'`,
    [id],
  );
  return result.affectedRows > 0;
}

export async function revokePendingInvitationsForCompany(companyId, executor = db) {
  const [result] = await executor.execute(
    `UPDATE invitations SET status = 'REVOKED'
     WHERE company_id = ? AND status = 'PENDING'`,
    [companyId],
  );
  return result.affectedRows;
}
