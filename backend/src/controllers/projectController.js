import {
  listProjects,
  getProject,
  addProject,
  editProject,
  removeProject,
  listProjectAssignments,
  assignEmployee,
  unassignEmployee
} from "../services/projectService.js";

export async function getAllProjects(req, res) {
  const { departmentId, status, managerId, search } = req.query;
  const projects = await listProjects({
    departmentId: departmentId ? Number(departmentId) : undefined,
    status,
    managerId: managerId ? Number(managerId) : undefined,
    search
  });
  res.json({ success: true, data: projects });
}

export async function getProjectById(req, res) {
  const project = await getProject(Number(req.params.id));
  res.json({ success: true, data: project });
}

export async function createProjectHandler(req, res) {
  const project = await addProject(req.body);
  res.status(201).json({ success: true, data: project });
}

export async function updateProjectHandler(req, res) {
  const project = await editProject(Number(req.params.id), req.body);
  res.json({ success: true, data: project });
}

export async function deleteProjectHandler(req, res) {
  await removeProject(Number(req.params.id));
  res.json({ success: true, message: "Project deleted" });
}

export async function getProjectAssignments(req, res) {
  const activeOnly = req.query.activeOnly !== "false";
  const assignments = await listProjectAssignments(Number(req.params.id), { activeOnly });
  res.json({ success: true, data: assignments });
}

export async function assignEmployeeToProjectHandler(req, res) {
  const assignment = await assignEmployee(Number(req.params.id), req.body);
  res.status(201).json({ success: true, data: assignment });
}

export async function unassignEmployeeFromProjectHandler(req, res) {
  await unassignEmployee(Number(req.params.id), Number(req.params.employeeId));
  res.json({ success: true, message: "Employee unassigned from project" });
}
