import {
  findAllMaterialRequests,
  findMaterialRequestById,
  findMaterialRequestLogs
} from "../models/materialRequestModel.js";
import { findProjectByIdForCompany } from "../models/projectModel.js";
import { ROLES } from "../constants/roles.js";
import { httpError } from "../utils/httpError.js";
import { withTransaction } from "../utils/transaction.js";

function getWorkerRequesterScope(actor) {
  const role = actor?.role ? String(actor.role).trim().toLowerCase() : null;
  if (role !== ROLES.WORKER) return null;

  const userId = Number(actor?.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw httpError(403, "Invalid user context for material request access");
  }
  return userId;
}

export async function listMaterialRequests({ actor = null, ...filters }) {
  const requestedBy = getWorkerRequesterScope(actor);
  return findAllMaterialRequests({ ...filters, requestedBy });
}

export async function getMaterialRequest(id, companyId, actor = null) {
  if (!companyId) throw httpError(400, "companyId is required");
  const requestedBy = getWorkerRequesterScope(actor);
  const request = await findMaterialRequestById(id, companyId, undefined, { requestedBy });
  if (!request) throw httpError(404, "Material request not found");
  return request;
}

export async function listMaterialRequestLogs(id, companyId, actor = null) {
  await getMaterialRequest(id, companyId, actor);
  return findMaterialRequestLogs(id, companyId);
}

export async function submitMaterialRequest(payload, { companyId, userId }) {
  const { project_id, needed_by = null, notes = null, items } = payload;

  if (!project_id) throw httpError(400, "project_id is required");
  if (!Array.isArray(items) || items.length === 0) {
    throw httpError(400, "items array is required and cannot be empty");
  }

  return withTransaction(async (conn) => {
    const [compRows] = await conn.query(`SELECT id FROM companies WHERE id = ?`, [companyId]);
    if (!compRows[0]) throw httpError(404, "Company not found");

    const project = await findProjectByIdForCompany(project_id, companyId, conn);
    if (!project) throw httpError(404, "Project not found for this company");

    for (const item of items) {
      const qty = Number(item.quantity_requested);
      if (!item.material_id || !Number.isFinite(qty) || qty <= 0) {
        throw httpError(400, "Each item requires material_id and positive quantity_requested");
      }
      const [matRows] = await conn.query(
        `SELECT id FROM materials WHERE id = ? AND company_id = ?`,
        [item.material_id, companyId]
      );
      if (!matRows[0]) {
        throw httpError(404, `Material ${item.material_id} not found for this company`);
      }
    }

    const [reqResult] = await conn.query(
      `INSERT INTO material_requests (company_id, project_id, requested_by, status, needed_by, notes)
       VALUES (?, ?, ?, 'pending', ?, ?)`,
      [companyId, project_id, userId, needed_by, notes]
    );
    const requestId = reqResult.insertId;

    for (const item of items) {
      await conn.query(
        `INSERT INTO material_request_items (request_id, material_id, quantity_requested, notes)
         VALUES (?, ?, ?, ?)`,
        [requestId, item.material_id, Number(item.quantity_requested), item.notes ?? null]
      );
    }

    await conn.query(
      `INSERT INTO material_request_logs (company_id, request_id, action, from_status, to_status, actor_id, comment)
       VALUES (?, ?, 'submitted', NULL, 'pending', ?, ?)`,
      [companyId, requestId, userId, notes]
    );

    return findMaterialRequestById(requestId, companyId, conn);
  });
}

async function decideMaterialRequest(id, { companyId, userId, review_comment = null, decision, items = null }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT id, company_id, requested_by, status
       FROM material_requests
       WHERE id = ? AND company_id = ? FOR UPDATE`,
      [id, companyId]
    );
    const request = rows[0];
    if (!request) throw httpError(404, "Material request not found for this company");

    if (request.status !== "pending") {
      throw httpError(400, `Request is already ${request.status} and cannot be modified`);
    }

    if (Number(request.requested_by) === Number(userId)) {
      throw httpError(403, "You cannot approve or reject your own material request");
    }

    await conn.query(
      `UPDATE material_requests
       SET status = ?, reviewed_by = ?, review_comment = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id = ? AND company_id = ?`,
      [decision, userId, review_comment, id, companyId]
    );

    if (decision === "approved") {
      if (Array.isArray(items) && items.length > 0) {
        const [existingItems] = await conn.query(
          `SELECT id, quantity_requested FROM material_request_items WHERE request_id = ?`,
          [id]
        );
        const requestedByItemId = new Map(
          existingItems.map((row) => [Number(row.id), Number(row.quantity_requested)])
        );

        for (const item of items) {
          if (item.id && item.quantity_approved !== undefined) {
            const itemId = Number(item.id);
            const maxQty = requestedByItemId.get(itemId);
            if (maxQty === undefined) {
              throw httpError(400, `Item ${item.id} does not belong to material request ${id}`);
            }
            const qtyApproved = Number(item.quantity_approved);
            if (!Number.isFinite(qtyApproved) || qtyApproved < 0 || qtyApproved > maxQty) {
              throw httpError(
                400,
                `quantity_approved for item ${item.id} must be between 0 and quantity_requested (${maxQty})`
              );
            }
            await conn.query(
              `UPDATE material_request_items SET quantity_approved = ? WHERE id = ? AND request_id = ?`,
              [qtyApproved, itemId, id]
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

    await conn.query(
      `INSERT INTO material_request_logs (company_id, request_id, action, from_status, to_status, actor_id, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [companyId, id, decision, request.status, decision, userId, review_comment]
    );

    return findMaterialRequestById(id, companyId, conn);
  });
}

export async function approveMaterialRequest(id, payload, authContext) {
  return decideMaterialRequest(id, { ...payload, ...authContext, decision: "approved" });
}

export async function rejectMaterialRequest(id, payload, authContext) {
  return decideMaterialRequest(id, { ...payload, ...authContext, decision: "rejected" });
}
