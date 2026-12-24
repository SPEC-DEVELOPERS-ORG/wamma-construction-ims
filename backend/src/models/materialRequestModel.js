import db from "../config/database.js";

export async function findAllMaterialRequests({
  companyId,
  projectId,
  status,
  requestedBy = null,
  limit = 50,
  offset = 0
} = {}) {
  const conditions = ["mr.company_id = ?"];
  const params = [companyId];

  if (projectId) {
    conditions.push("mr.project_id = ?");
    params.push(projectId);
  }
  if (status) {
    conditions.push("mr.status = ?");
    params.push(status);
  }
  if (requestedBy !== null && requestedBy !== undefined) {
    conditions.push("mr.requested_by = ?");
    params.push(requestedBy);
  }

  params.push(limit, offset);
  const where = `WHERE ${conditions.join(" AND ")}`;
  const [rows] = await db.query(
    `SELECT mr.id, mr.company_id, mr.project_id, p.name AS project_name,
            mr.requested_by, mr.status, mr.needed_by, mr.notes,
            mr.reviewed_by, mr.review_comment, mr.reviewed_at,
            mr.created_at, mr.updated_at
     FROM material_requests mr
     INNER JOIN projects p ON p.id = mr.project_id
     ${where}
     ORDER BY mr.created_at DESC, mr.id DESC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findMaterialRequestById(
  id,
  companyId,
  conn = db,
  { requestedBy = null } = {}
) {
  if (!companyId) {
    throw new Error("companyId is required for findMaterialRequestById");
  }
  const conditions = ["mr.id = ?", "mr.company_id = ?"];
  const params = [id, companyId];
  if (requestedBy !== null && requestedBy !== undefined) {
    conditions.push("mr.requested_by = ?");
    params.push(requestedBy);
  }

  const [requests] = await conn.query(
    `SELECT mr.id, mr.company_id, mr.project_id, p.name AS project_name,
            mr.requested_by, mr.status, mr.needed_by, mr.notes,
            mr.reviewed_by, mr.review_comment, mr.reviewed_at,
            mr.created_at, mr.updated_at
     FROM material_requests mr
     INNER JOIN projects p ON p.id = mr.project_id
     WHERE ${conditions.join(" AND ")}`,
    params
  );
  const request = requests[0];
  if (!request) return null;

  const [items] = await conn.query(
    `SELECT mri.id, mri.request_id, mri.material_id, m.name AS material_name,
            m.sku, m.unit, mri.quantity_requested, mri.quantity_approved, mri.notes
     FROM material_request_items mri
     INNER JOIN materials m ON m.id = mri.material_id AND m.company_id = ?
     WHERE mri.request_id = ?`,
    [request.company_id, id]
  );
  request.items = items;
  return request;
}

export async function findMaterialRequestLogs(requestId, companyId, conn = db) {
  if (!companyId) {
    throw new Error("companyId is required for findMaterialRequestLogs");
  }
  const [rows] = await conn.query(
    `SELECT l.id, l.company_id, l.request_id, l.action, l.from_status, l.to_status,
            l.actor_id, u.full_name AS actor_name, l.comment, l.created_at
     FROM material_request_logs l
     LEFT JOIN users u ON u.id = l.actor_id
     WHERE l.request_id = ? AND l.company_id = ?
     ORDER BY l.created_at ASC, l.id ASC`,
    [requestId, companyId]
  );
  return rows;
}
