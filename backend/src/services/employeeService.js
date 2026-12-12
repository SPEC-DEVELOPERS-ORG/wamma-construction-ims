import {
  findAllEmployees,
  findEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee
} from "../models/employeeModel.js";
import { findDepartmentById } from "../models/departmentModel.js";
import { findAssignmentsByEmployee } from "../models/assignmentModel.js";

const VALID_EMPLOYEE_STATUSES = new Set(["active", "on_leave", "inactive"]);

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function listEmployees(filters) {
  return findAllEmployees(filters);
}

export async function getEmployee(id) {
  const employee = await findEmployeeById(id);
  if (!employee) {
    throw httpError(404, "Employee not found");
  }
  return employee;
}

export async function getEmployeeProjects(id, { activeOnly = true } = {}) {
  await getEmployee(id);
  return findAssignmentsByEmployee(id, { activeOnly });
}

export async function addEmployee(payload) {
  const required = ["employee_code", "full_name", "email", "position", "hire_date"];
  for (const field of required) {
    if (!payload?.[field] || !String(payload[field]).trim()) {
      throw httpError(400, `${field} is required`);
    }
  }

  if (payload.status && !VALID_EMPLOYEE_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid employee status");
  }

  if (payload.department_id) {
    const dept = await findDepartmentById(payload.department_id);
    if (!dept) {
      throw httpError(404, "Department not found");
    }
  }

  try {
    return await createEmployee(payload);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Employee with this code or email already exists");
    }
    throw err;
  }
}

export async function editEmployee(id, payload) {
  await getEmployee(id);

  if (payload.status !== undefined && !VALID_EMPLOYEE_STATUSES.has(payload.status)) {
    throw httpError(400, "Invalid employee status");
  }

  if (payload.department_id !== undefined && payload.department_id !== null) {
    const dept = await findDepartmentById(payload.department_id);
    if (!dept) {
      throw httpError(404, "Department not found");
    }
  }

  try {
    return await updateEmployee(id, payload);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Employee with this code or email already exists");
    }
    throw err;
  }
}

export async function removeEmployee(id) {
  const deleted = await deleteEmployee(id);
  if (!deleted) {
    throw httpError(404, "Employee not found");
  }
}
