import {
  listEmployees,
  getEmployee,
  getEmployeeProjects,
  addEmployee,
  editEmployee,
  removeEmployee
} from "../services/employeeService.js";

export async function getAllEmployees(req, res) {
  const { departmentId, status, search } = req.query;
  const employees = await listEmployees({
    departmentId: departmentId ? Number(departmentId) : undefined,
    status,
    search
  });
  res.json({ success: true, data: employees });
}

export async function getEmployeeById(req, res) {
  const employee = await getEmployee(Number(req.params.id));
  res.json({ success: true, data: employee });
}

export async function getEmployeeAssignments(req, res) {
  const activeOnly = req.query.activeOnly !== "false";
  const assignments = await getEmployeeProjects(Number(req.params.id), { activeOnly });
  res.json({ success: true, data: assignments });
}

export async function createEmployeeHandler(req, res) {
  const employee = await addEmployee(req.body);
  res.status(201).json({ success: true, data: employee });
}

export async function updateEmployeeHandler(req, res) {
  const employee = await editEmployee(Number(req.params.id), req.body);
  res.json({ success: true, data: employee });
}

export async function deleteEmployeeHandler(req, res) {
  await removeEmployee(Number(req.params.id));
  res.json({ success: true, message: "Employee deleted" });
}
