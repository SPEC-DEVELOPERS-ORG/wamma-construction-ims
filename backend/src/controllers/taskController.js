import {
  listTasks,
  getTask,
  addTask,
  editTask,
  removeTask,
} from "../services/taskService.js";

export async function getAllTasks(req, res) {
  const query = {
    ...req.query,
    ...(req.params.projectId ? { projectId: req.params.projectId } : {}),
  };
  const result = await listTasks(query, req.user);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getTaskById(req, res) {
  const task = await getTask(Number(req.params.id), req.user);
  res.json({ success: true, data: task });
}

export async function createTaskHandler(req, res) {
  const payload = {
    ...req.body,
    ...(req.params.projectId ? { project_id: Number(req.params.projectId) } : {}),
  };
  const task = await addTask(payload, req.user);
  res.status(201).json({ success: true, data: task });
}

export async function updateTaskHandler(req, res) {
  const task = await editTask(Number(req.params.id), req.body, req.user);
  res.json({ success: true, data: task });
}

export async function deleteTaskHandler(req, res) {
  await removeTask(Number(req.params.id), req.user);
  res.json({ success: true, message: "Task deleted." });
}
