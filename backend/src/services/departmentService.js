import {
  findAllDepartments,
  findDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
} from "../models/departmentModel.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function listDepartments() {
  return findAllDepartments();
}

export async function getDepartment(id) {
  const department = await findDepartmentById(id);
  if (!department) {
    throw httpError(404, "Department not found");
  }
  return department;
}

export async function addDepartment(payload) {
  if (!payload?.name || !String(payload.name).trim()) {
    throw httpError(400, "Department name is required");
  }
  try {
    return await createDepartment({
      name: String(payload.name).trim(),
      description: payload.description ?? null
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Department with this name already exists");
    }
    throw err;
  }
}

export async function editDepartment(id, payload) {
  await getDepartment(id);
  if (payload.name !== undefined && !String(payload.name).trim()) {
    throw httpError(400, "Department name cannot be empty");
  }
  try {
    return await updateDepartment(id, {
      name: payload.name !== undefined ? String(payload.name).trim() : undefined,
      description: payload.description
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      throw httpError(409, "Department with this name already exists");
    }
    throw err;
  }
}

export async function removeDepartment(id) {
  const deleted = await deleteDepartment(id);
  if (!deleted) {
    throw httpError(404, "Department not found");
  }
}
