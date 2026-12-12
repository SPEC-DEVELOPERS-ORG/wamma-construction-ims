import {
  findAllProjects,
  findProjectById,
  createProject,
  updateProject,
  deleteProject
} from "../models/projectModel.js";
import { findDepartmentById } from "../models/departmentModel.js";
import { findEmployeeById } from "../models/employeeModel.js";
import {
  findAssignmentsByProject,
  assignEmployeeToProject,
  removeEmployeeFromProject
} from "../models/assignmentModel.js";

const VALID_PROJECT_STATUSES = new Set([
  "planned",
  "active",
  "on_hold",
  "completed",
  "cancelled"
]);

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function listProjects(filters) {
  return findAllProjects(filters);
}

export async function getProject(id) {
  const project = await findProjectById(id);
  if (!project) {
    throw httpError(404, "Project not found");
  }
  return project;
}

export async function addProject(payload) {
  if (!payload?.project_code || !String(payload.project_code).trim()) {
    throw httpError(400, "project_code is required");
  }
  if (!payload?.name || !String(payload.name).trim()) {
    throw httpError(400, "name is required");
  }
  if (payload.status && !VALID_PROJECT_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid project status");
  }
  if (payload.department_id) {
    const dept = await findDepartmentById(payload.department_id);
    if (!dept) {
      throw httpError(404, "Department not found");
    }
  }
  if (payload.manager_id) {
    const manager = await findEmployeeById(payload.manager_id);
    if (!manager) {
      throw httpError(404, "Manager employee not found");
    }
  }

  try {
    return await createProject(payload);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Project with this project_code already exists");
    }
    throw err;
  }
}

export async function editProject(id, payload) {
  await getProject(id);

  if (payload.status !== undefined && !VALID_PROJECT_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid project status");
  }
  if (payload.department_id !== undefined && payload.department_id !== null) {
    const dept = await findDepartmentById(payload.department_id);
    if (!dept) {
      throw httpError(404, "Department not found");
    }
  }
  if (payload.manager_id !== undefined && payload.manager_id !== null) {
    const manager = await findEmployeeById(payload.manager_id);
    if (!manager) {
      throw httpError(404, "Manager employee not found");
    }
  }

  try {
    return await updateProject(id, payload);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Project with this project_code already exists");
    }
    throw err;
  }
}

export async function removeProject(id) {
  const deleted = await deleteProject(id);
  if (!deleted) {
    throw httpError(404, "Project not found");
  }
}

export async function listProjectAssignments(projectId, { activeOnly = true } = {}) {
  await getProject(projectId);
  return findAssignmentsByProject(projectId, { activeOnly });
}

export async function assignEmployee(projectId, { employee_id, project_role = "member" }) {
  if (!employee_id) {
    throw httpError(400, "employee_id is required");
  }
  await getProject(projectId);
  const employee = await findEmployeeById(employee_id);
  if (!employee) {
    throw httpError(404, "Employee not found");
  }
  return assignEmployeeToProject({
    project_id: projectId,
    employee_id,
    project_role
  });
}

export async function unassignEmployee(projectId, employeeId) {
  await getProject(projectId);
  const removed = await removeEmployeeFromProject(projectId, employeeId);
  if (!removed) {
    throw httpError(404, "Active assignment not found for this project and employee");
  }
}
