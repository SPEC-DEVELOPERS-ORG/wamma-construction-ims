import {
  listMaterialRequests,
  getMaterialRequest,
  listMaterialRequestLogs,
  submitMaterialRequest,
  approveMaterialRequest,
  rejectMaterialRequest
} from "../services/materialRequestService.js";
import { parsePagination } from "../utils/pagination.js";

export async function getAllMaterialRequests(req, res) {
  const { projectId, status } = req.query;
  const pagination = parsePagination(req.query);
  const requests = await listMaterialRequests({
    companyId: req.user.companyId,
    projectId: projectId ? Number(projectId) : undefined,
    status,
    actor: { id: req.user.id, role: req.user.role },
    ...pagination
  });
  res.json({ success: true, data: requests });
}

export async function getMaterialRequestById(req, res) {
  const request = await getMaterialRequest(Number(req.params.id), req.user.companyId, {
    id: req.user.id,
    role: req.user.role
  });
  res.json({ success: true, data: request });
}

export async function getMaterialRequestLogsHandler(req, res) {
  const logs = await listMaterialRequestLogs(Number(req.params.id), req.user.companyId, {
    id: req.user.id,
    role: req.user.role
  });
  res.json({ success: true, data: logs });
}

export async function submitMaterialRequestHandler(req, res) {
  const request = await submitMaterialRequest(req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.status(201).json({ success: true, data: request });
}

export async function approveMaterialRequestHandler(req, res) {
  const request = await approveMaterialRequest(Number(req.params.id), req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.json({ success: true, data: request });
}

export async function rejectMaterialRequestHandler(req, res) {
  const request = await rejectMaterialRequest(Number(req.params.id), req.body, {
    companyId: req.user.companyId,
    userId: req.user.id
  });
  res.json({ success: true, data: request });
}
