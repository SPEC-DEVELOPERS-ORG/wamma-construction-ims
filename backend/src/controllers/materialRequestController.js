import {
  listMaterialRequests,
  getMaterialRequest,
  submitMaterialRequest,
  approveMaterialRequest,
  rejectMaterialRequest
} from "../services/materialRequestService.js";

export async function getAllMaterialRequests(req, res) {
  const { companyId, projectId, status } = req.query;
  const requests = await listMaterialRequests({
    companyId: companyId ? Number(companyId) : undefined,
    projectId: projectId ? Number(projectId) : undefined,
    status
  });
  res.json({ success: true, data: requests });
}

export async function getMaterialRequestById(req, res) {
  const companyId = req.query.companyId ? Number(req.query.companyId) : null;
  const request = await getMaterialRequest(Number(req.params.id), companyId);
  res.json({ success: true, data: request });
}

export async function submitMaterialRequestHandler(req, res) {
  const request = await submitMaterialRequest(req.body);
  res.status(201).json({ success: true, data: request });
}

export async function approveMaterialRequestHandler(req, res) {
  const request = await approveMaterialRequest(Number(req.params.id), req.body);
  res.json({ success: true, data: request });
}

export async function rejectMaterialRequestHandler(req, res) {
  const request = await rejectMaterialRequest(Number(req.params.id), req.body);
  res.json({ success: true, data: request });
}
