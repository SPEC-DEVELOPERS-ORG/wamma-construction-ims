import * as defaultAttendanceModel from "../models/attendanceModel.js";
import * as defaultProjectModel from "../models/projectModel.js";
import * as defaultEmployeeModel from "../models/employeeModel.js";
import * as defaultAssignmentModel from "../models/assignmentModel.js";
import * as defaultUserModel from "../models/userModel.js";
import AppError from "../utils/AppError.js";
import { parsePaginationQuery } from "../utils/pagination.js";
import {
  assertCanManageProject,
  isAdmin,
  isProjectManager,
  isUserAssignedToProject,
  resolveEmployeeForUser,
} from "../utils/accessControl.js";
import {
  assertDateOrder,
  parseNumberInRange,
  parseOptionalDate,
  parseOptionalString,
  parsePositiveInt,
  parseRequiredDate,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";

export const VALID_ATTENDANCE_STATUSES = new Set([
  "present",
  "absent",
  "late",
  "leave",
]);

export function createAttendanceService({
  attendanceModel = defaultAttendanceModel,
  projectModel = defaultProjectModel,
  employeeModel = defaultEmployeeModel,
  assignmentModel = defaultAssignmentModel,
  userModel = defaultUserModel,
} = {}) {
  async function findProjectOrThrow(projectId) {
    const project = await projectModel.findProjectById(projectId);
    if (!project) {
      throw new AppError("Project not found.", 404);
    }
    return project;
  }

  async function listAttendance(query = {}, currentUser = null) {
    const pagination = parsePaginationQuery(
      query,
      attendanceModel.ATTENDANCE_SORT_FIELDS,
      "work_date",
      "desc",
    );

    const projectId =
      query.projectId !== undefined && query.projectId !== ""
        ? parsePositiveInt(query.projectId, "projectId")
        : undefined;
    const userId =
      query.userId !== undefined && query.userId !== ""
        ? parsePositiveInt(query.userId, "userId")
        : undefined;
    const status =
      query.status !== undefined && query.status !== ""
        ? validateEnumValue(query.status, VALID_ATTENDANCE_STATUSES, "status")
        : undefined;
    const fromDate = parseOptionalDate(query.fromDate, "fromDate");
    const toDate = parseOptionalDate(query.toDate, "toDate");
    assertDateOrder(fromDate, toDate, "fromDate", "toDate");
    const search = parseSearchQuery(query.search);

    let scopedUserId;
    let scopedManagerOrUser;

    if (currentUser && !isAdmin(currentUser)) {
      if (isProjectManager(currentUser)) {
        const employee = await resolveEmployeeForUser(currentUser, {
          userModel,
          employeeModel,
        });
        scopedManagerOrUser = {
          managerEmployeeId: employee?.id || null,
          userId: Number(currentUser.id),
        };
      } else {
        if (userId && Number(userId) !== Number(currentUser.id)) {
          throw new AppError(
            "You can only view your own attendance records.",
            403,
          );
        }
        scopedUserId = Number(currentUser.id);
      }
    }

    return attendanceModel.findAllAttendance({
      projectId,
      userId,
      status,
      fromDate,
      toDate,
      search,
      scopedUserId,
      scopedManagerOrUser,
      ...pagination,
    });
  }

  async function getAttendance(id, currentUser = null) {
    const record = await attendanceModel.findAttendanceById(id);
    if (!record) {
      throw new AppError("Attendance record not found.", 404);
    }

    if (currentUser && !isAdmin(currentUser)) {
      const isOwner = Number(record.user_id) === Number(currentUser.id);
      if (!isOwner) {
        const project = await findProjectOrThrow(record.project_id);
        await assertCanManageProject(currentUser, project, {
          userModel,
          employeeModel,
        });
      }
    }

    return record;
  }

  async function addAttendance(payload, currentUser = null) {
    const project_id = parsePositiveInt(payload?.project_id, "project_id");
    const project = await findProjectOrThrow(project_id);

    const targetUserId =
      payload?.user_id !== undefined && payload?.user_id !== ""
        ? parsePositiveInt(payload.user_id, "user_id")
        : currentUser
          ? parsePositiveInt(currentUser.id, "user_id")
          : null;

    if (!targetUserId) {
      throw new AppError("user_id is required.", 400);
    }

    if (currentUser && !isAdmin(currentUser)) {
      if (isProjectManager(currentUser)) {
        await assertCanManageProject(currentUser, project, {
          userModel,
          employeeModel,
        });
      } else {
        if (Number(targetUserId) !== Number(currentUser.id)) {
          throw new AppError(
            "You can only record attendance for yourself.",
            403,
          );
        }
        const assigned = await isUserAssignedToProject(currentUser, project, {
          userModel,
          employeeModel,
          assignmentModel,
        });
        if (!assigned) {
          throw new AppError(
            "You are not actively assigned to this project.",
            403,
          );
        }
      }
    }

    const userRecord = await userModel.findUserById(targetUserId);
    if (!userRecord) {
      throw new AppError("User not found.", 404);
    }
    if (userRecord.is_active !== undefined && !userRecord.is_active) {
      throw new AppError("Cannot record attendance for an inactive user.", 400);
    }

    const work_date = parseRequiredDate(payload?.work_date, "work_date");
    const status = payload?.status
      ? validateEnumValue(payload.status, VALID_ATTENDANCE_STATUSES, "status")
      : "present";
    const hours_worked =
      payload?.hours_worked !== undefined && payload?.hours_worked !== ""
        ? parseNumberInRange(payload.hours_worked, "hours_worked", {
            min: 0,
            max: 24,
          })
        : 0;
    const notes = parseOptionalString(payload?.notes, "notes");

    try {
      return await attendanceModel.createAttendance({
        user_id: targetUserId,
        project_id,
        work_date,
        status,
        hours_worked,
        notes: notes ?? null,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Attendance has already been recorded for this user, project, and date.",
          409,
        );
      }
      throw err;
    }
  }

  async function editAttendance(id, payload, currentUser = null) {
    const existing = await attendanceModel.findAttendanceById(id);
    if (!existing) {
      throw new AppError("Attendance record not found.", 404);
    }

    if (currentUser && !isAdmin(currentUser)) {
      const isOwner = Number(existing.user_id) === Number(currentUser.id);
      if (!isOwner) {
        const project = await findProjectOrThrow(existing.project_id);
        await assertCanManageProject(currentUser, project, {
          userModel,
          employeeModel,
        });
      }
    }

    if (
      (payload?.user_id !== undefined &&
        Number(payload.user_id) !== Number(existing.user_id)) ||
      (payload?.project_id !== undefined &&
        Number(payload.project_id) !== Number(existing.project_id))
    ) {
      throw new AppError(
        "user_id and project_id cannot be modified on an existing attendance record.",
        400,
      );
    }

    const updates = {};
    if (payload?.work_date !== undefined) {
      updates.work_date = parseRequiredDate(payload.work_date, "work_date");
    }
    if (payload?.status !== undefined) {
      updates.status = validateEnumValue(
        payload.status,
        VALID_ATTENDANCE_STATUSES,
        "status",
      );
    }
    if (payload?.hours_worked !== undefined) {
      updates.hours_worked = parseNumberInRange(
        payload.hours_worked,
        "hours_worked",
        { min: 0, max: 24 },
      );
    }
    if (payload?.notes !== undefined) {
      updates.notes = parseOptionalString(payload.notes, "notes");
    }

    try {
      return await attendanceModel.updateAttendance(id, updates);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Attendance has already been recorded for this user, project, and date.",
          409,
        );
      }
      throw err;
    }
  }

  async function removeAttendance(id, currentUser = null) {
    const existing = await attendanceModel.findAttendanceById(id);
    if (!existing) {
      throw new AppError("Attendance record not found.", 404);
    }

    if (currentUser) {
      const project = await findProjectOrThrow(existing.project_id);
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    await attendanceModel.deleteAttendance(id);
  }

  return {
    listAttendance,
    getAttendance,
    addAttendance,
    editAttendance,
    removeAttendance,
  };
}

export const {
  listAttendance,
  getAttendance,
  addAttendance,
  editAttendance,
  removeAttendance,
} = createAttendanceService();
