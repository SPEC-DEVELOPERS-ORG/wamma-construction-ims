import { findAllMaterialRequests, findMaterialRequestById } from "../models/materialRequestModel.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";

export async function listMaterialRequests(filters) {
  return findAllMaterialRequests(filters);
}

export async function getMaterialRequest(id, companyId = null) {
  const request = await findMaterialRequestById(id, companyId);
  if (!request) throw httpError(404, "Material request not found");
  return request;
}

export async function submitMaterialRequest(payload) {
  const { company_id, project_id, requested_by, needed_by = null, notes = null, items } = payload;

  if (!company_id) throw httpError(400, "company_id is required");
  if (!project_id) throw httpError(400, "project_id is required");
  if (!requested_by) throw httpError(400, "requested_by is required");
  if (!Array.isArray(items) || items.length === 0) {
    throw httpError(400, "items array is required and cannot be empty");
  }

  return withTransaction(async (conn) => {
    const [projRows] = await conn.query(`SELECT id, company_id FROM projects WHERE id = ?`, [project_id]);
    const project = projRows[0];
    if (!project) throw httpError(404, "Project not found");
    if (project.company_id && Number(project.company_id) !== Number(company_id)) {
      throw httpError(403, "Project does not belong to the specified company");
    }

    for (const item of items) {
      const qty = Number(item.quantity_requested);
      if (!item.material_id || !Number.isFinite(qty) || qty <= 0) {
        throw httpError(400, "Each item requires material_id and positive quantity_requested");
      }
    }

    const [reqResult] = await conn.query(
      `INSERT INTO material_requests (company_id, project_id, requested_by, status, needed_by, notes)
       VALUES (?, ?, ?, 'pending', ?, ?)`,
      [company_id, project_id, requested_by, needed_by, notes]
    );
    const requestId = reqResult.insertId;

    for (const item of items) {
      await conn.query(
        `INSERT INTO material_request_items (request_id, material_id, quantity_requested, notes)
         VALUES (?, ?, ?, ?)`,
        [requestId, item.material_id, Number(item.quantity_requested), item.notes ?? null]
      );
    }

    return findMaterialRequestById(requestId, company_id, conn);
  });
}

async function decideMaterialRequest(id, { company_id, reviewed_by, review_comment = null, decision, items = null }) {
  if (!company_id) throw httpError(400, "company_id is required");
  if (!reviewed_by) throw httpError(400, "reviewed_by is required");

  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT id, company_id, requested_by, status
       FROM material_requests
       WHERE id = ? AND company_id = ? FOR UPDATE`,
      [id, company_id]
    );
    const request = rows[0];
    if (!request) throw httpError(404, "Material request not found for this company");

    if (request.status !== "pending") {
      throw httpError(400, `Request is already ${request.status} and cannot be modified`);
    }

    if (Number(request.requested_by) === Number(reviewed_by)) {
      throw httpError(403, "You cannot approve or reject your own material request");
    }

    await conn.query(
      `UPDATE material_requests
       SET status = ?, reviewed_by = ?, review_comment = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [decision, reviewed_by, review_comment, id]
    );

    if (decision === "approved") {
      if (Array.isArray(items) && items.length > 0) {
        for (const item of items) {
          if (item.id && item.quantity_approved !== undefined) {
            await conn.query(
              `UPDATE material_request_items SET quantity_approved = ? WHERE id = ? AND request_id = ?`,
              [Number(item.quantity_approved), item.id, id]
            );
          }
        }
      } else {
        await conn.query(
          `UPDATE material_request_items SET quantity_approved = quantity_requested WHERE request_id = ?`,
          [id]
        );
      }
    }

    return findMaterialRequestById(id, company_id, conn);
  });
}

export async function approveMaterialRequest(id, payload) {
  return decideMaterialRequest(id, { ...payload, decision: "approved" });
}

export async function rejectMaterialRequest(id, payload) {
  return decideMaterialRequest(id, { ...payload, decision: "rejected" });
}
