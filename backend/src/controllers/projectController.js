import {
  listProjects,
  getProject,
  addProject,
  editProject,
  removeProject,
  listProjectAssignments,
  assignEmployee,
  editProjectAssignment,
  unassignEmployee,
} from "../services/projectService.js";

export async function getAllProjects(req, res) {
  const result = await listProjects(req.query, req.user);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getProjectById(req, res) {
  const project = await getProject(Number(req.params.id), req.user);
  res.json({ success: true, data: project });
}

export async function createProjectHandler(req, res) {
  const project = await addProject(req.body, req.user);
  res.status(201).json({ success: true, data: project });
}

export async function updateProjectHandler(req, res) {
  const project = await editProject(Number(req.params.id), req.body, req.user);
  res.json({ success: true, data: project });
}

export async function deleteProjectHandler(req, res) {
  await removeProject(Number(req.params.id), req.user);
  res.json({ success: true, message: "Project deleted." });
}

export async function getProjectAssignments(req, res) {
  const result = await listProjectAssignments(
    Number(req.params.id),
    req.query,
    req.user,
  );
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function assignEmployeeToProjectHandler(req, res) {
  const assignment = await assignEmployee(
    Number(req.params.id),
    req.body,
    req.user,
  );
  res.status(201).json({ success: true, data: assignment });
}

export async function updateProjectAssignmentHandler(req, res) {
  const assignment = await editProjectAssignment(
    Number(req.params.id),
    Number(req.params.employeeId),
    req.body,
    req.user,
  );
  res.json({ success: true, data: assignment });
}

export async function unassignEmployeeFromProjectHandler(req, res) {
  await unassignEmployee(
    Number(req.params.id),
    Number(req.params.employeeId),
    req.user,
  );
  res.json({ success: true, message: "Employee unassigned from project." });
}
