import db from "../config/database.js";

export async function findAllMaterialRequests({ companyId, projectId, status, limit = 50, offset = 0 } = {}) {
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
     ORDER BY mr.created_at DESC
     LIMIT ? OFFSET ?`,
    params
  );
  return rows;
}

export async function findMaterialRequestById(id, companyId = null, conn = db) {
  const params = [id];
  let companyClause = "";
  if (companyId) {
    companyClause = "AND mr.company_id = ?";
    params.push(companyId);
  }

  const [requests] = await conn.query(
    `SELECT mr.id, mr.company_id, mr.project_id, p.name AS project_name,
            mr.requested_by, mr.status, mr.needed_by, mr.notes,
            mr.reviewed_by, mr.review_comment, mr.reviewed_at,
            mr.created_at, mr.updated_at
     FROM material_requests mr
     INNER JOIN projects p ON p.id = mr.project_id
     WHERE mr.id = ? ${companyClause}`,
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
