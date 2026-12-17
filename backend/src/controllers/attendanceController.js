import {
  listAttendance,
  getAttendance,
  addAttendance,
  editAttendance,
  removeAttendance,
} from "../services/attendanceService.js";

export async function getAllAttendance(req, res) {
  const query = {
    ...req.query,
    ...(req.params.projectId ? { projectId: req.params.projectId } : {}),
  };
  const result = await listAttendance(query, req.user);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getAttendanceById(req, res) {
  const record = await getAttendance(Number(req.params.id), req.user);
  res.json({ success: true, data: record });
}

export async function createAttendanceHandler(req, res) {
  const payload = {
    ...req.body,
    ...(req.params.projectId ? { project_id: Number(req.params.projectId) } : {}),
  };
  const record = await addAttendance(payload, req.user);
  res.status(201).json({ success: true, data: record });
}

export async function updateAttendanceHandler(req, res) {
  const record = await editAttendance(
    Number(req.params.id),
    req.body,
    req.user,
  );
  res.json({ success: true, data: record });
}

export async function deleteAttendanceHandler(req, res) {
  await removeAttendance(Number(req.params.id), req.user);
  res.json({ success: true, message: "Attendance record deleted." });
}
