import {
  listDepartments,
  getDepartment,
  addDepartment,
  editDepartment,
  removeDepartment,
} from "../services/departmentService.js";

export async function getAllDepartments(req, res) {
  const result = await listDepartments(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getDepartmentById(req, res) {
  const department = await getDepartment(Number(req.params.id));
  res.json({ success: true, data: department });
}

export async function createDepartmentHandler(req, res) {
  const department = await addDepartment(req.body);
  res.status(201).json({ success: true, data: department });
}

export async function updateDepartmentHandler(req, res) {
  const department = await editDepartment(Number(req.params.id), req.body);
  res.json({ success: true, data: department });
}

export async function deleteDepartmentHandler(req, res) {
  await removeDepartment(Number(req.params.id));
  res.json({ success: true, message: "Department deleted." });
}
