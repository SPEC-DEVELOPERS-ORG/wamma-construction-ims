import {
  listMilestones,
  getMilestone,
  addMilestone,
  editMilestone,
  removeMilestone,
} from "../services/milestoneService.js";

export async function getAllMilestones(req, res) {
  const query = {
    ...req.query,
    ...(req.params.projectId ? { projectId: req.params.projectId } : {}),
  };
  const result = await listMilestones(query, req.user);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getMilestoneById(req, res) {
  const milestone = await getMilestone(Number(req.params.id), req.user);
  res.json({ success: true, data: milestone });
}

export async function createMilestoneHandler(req, res) {
  const payload = {
    ...req.body,
    ...(req.params.projectId ? { project_id: Number(req.params.projectId) } : {}),
  };
  const milestone = await addMilestone(payload, req.user);
  res.status(201).json({ success: true, data: milestone });
}

export async function updateMilestoneHandler(req, res) {
  const milestone = await editMilestone(
    Number(req.params.id),
    req.body,
    req.user,
  );
  res.json({ success: true, data: milestone });
}

export async function deleteMilestoneHandler(req, res) {
  await removeMilestone(Number(req.params.id), req.user);
  res.json({ success: true, message: "Milestone deleted." });
}
