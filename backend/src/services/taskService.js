import * as defaultTaskModel from "../models/taskModel.js";
import * as defaultProjectModel from "../models/projectModel.js";
import * as defaultMilestoneModel from "../models/milestoneModel.js";
import * as defaultEmployeeModel from "../models/employeeModel.js";
import * as defaultUserModel from "../models/userModel.js";
import AppError from "../utils/AppError.js";
import { buildPaginationMeta, parsePaginationQuery } from "../utils/pagination.js";
import {
  assertCanManageProject,
  isAdmin,
  isProjectManager,
  resolveEmployeeForUser,
} from "../utils/accessControl.js";
import {
  assertDateOrder,
  parseOptionalDate,
  parseOptionalPositiveInt,
  parseOptionalString,
  parsePositiveInt,
  parseRequiredString,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";

export const VALID_TASK_PRIORITIES = new Set(["low", "medium", "high", "critical"]);
export const VALID_TASK_STATUSES = new Set(["todo", "in_progress", "review", "done"]);

export function createTaskService({
  taskModel = defaultTaskModel,
  projectModel = defaultProjectModel,
  milestoneModel = defaultMilestoneModel,
  employeeModel = defaultEmployeeModel,
  userModel = defaultUserModel,
} = {}) {
  async function findProjectOrThrow(projectId) {
    const project = await projectModel.findProjectById(projectId);
    if (!project) {
      throw new AppError("Project not found.", 404);
    }
    return project;
  }

  async function validateTaskReferences(projectId, { milestone_id, assigned_to }) {
    if (milestone_id) {
      const milestone = await milestoneModel.findMilestoneById(milestone_id);
      if (!milestone) {
        throw new AppError("Milestone not found.", 404);
      }
      if (Number(milestone.project_id) !== Number(projectId)) {
        throw new AppError(
          "Milestone does not belong to the specified project.",
          400,
        );
      }
    }
    if (assigned_to) {
      const assignee = await userModel.findUserById(assigned_to);
      if (!assignee) {
        throw new AppError("Assigned user not found.", 404);
      }
    }
  }

  async function listTasks(query = {}, currentUser = null) {
    const pagination = parsePaginationQuery(
      query,
      taskModel.TASK_SORT_FIELDS,
      "created_at",
      "desc",
    );

    const projectId =
      query.projectId !== undefined && query.projectId !== ""
        ? parsePositiveInt(query.projectId, "projectId")
        : undefined;
    const milestoneId =
      query.milestoneId !== undefined && query.milestoneId !== ""
        ? parsePositiveInt(query.milestoneId, "milestoneId")
        : undefined;
    const assignedTo =
      query.assignedTo !== undefined && query.assignedTo !== ""
        ? parsePositiveInt(query.assignedTo, "assignedTo")
        : undefined;
    const priority =
      query.priority !== undefined && query.priority !== ""
        ? validateEnumValue(query.priority, VALID_TASK_PRIORITIES, "priority")
        : undefined;
    const status =
      query.status !== undefined && query.status !== ""
        ? validateEnumValue(query.status, VALID_TASK_STATUSES, "status")
        : undefined;
    const dueBefore = parseOptionalDate(query.dueBefore, "dueBefore");
    const dueAfter = parseOptionalDate(query.dueAfter, "dueAfter");
    assertDateOrder(dueAfter, dueBefore, "dueAfter", "dueBefore");
    const search = parseSearchQuery(query.search);

    let scopedUserId;
    let scopedManagerEmployeeId;

    if (currentUser && !isAdmin(currentUser)) {
      if (isProjectManager(currentUser)) {
        const employee = await resolveEmployeeForUser(currentUser, {
          userModel,
          employeeModel,
        });
        if (!employee) {
          return {
            items: [],
            pagination: buildPaginationMeta(0, pagination.page, pagination.limit),
          };
        }
        scopedManagerEmployeeId = employee.id;
      } else {
        if (assignedTo && Number(assignedTo) !== Number(currentUser.id)) {
          throw new AppError(
            "You can only view tasks assigned to you.",
            403,
          );
        }
        scopedUserId = Number(currentUser.id);
      }
    }

    return taskModel.findAllTasks({
      projectId,
      milestoneId,
      assignedTo,
      priority,
      status,
      dueBefore,
      dueAfter,
      search,
      scopedUserId,
      scopedManagerEmployeeId,
      ...pagination,
    });
  }

  async function getTask(id, currentUser = null) {
    const task = await taskModel.findTaskById(id);
    if (!task) {
      throw new AppError("Task not found.", 404);
    }

    if (currentUser && !isAdmin(currentUser)) {
      const isAssignee =
        task.assigned_to !== null &&
        Number(task.assigned_to) === Number(currentUser.id);

      if (!isAssignee) {
        const project = await findProjectOrThrow(task.project_id);
        await assertCanManageProject(currentUser, project, {
          userModel,
          employeeModel,
        });
      }
    }

    return task;
  }

  async function addTask(payload, currentUser = null) {
    const project_id = parsePositiveInt(payload?.project_id, "project_id");
    const project = await findProjectOrThrow(project_id);

    if (currentUser) {
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    const milestone_id = parseOptionalPositiveInt(
      payload?.milestone_id,
      "milestone_id",
    );
    const assigned_to = parseOptionalPositiveInt(
      payload?.assigned_to,
      "assigned_to",
    );
    const title = parseRequiredString(payload?.title, "title", {
      min: 2,
      max: 150,
    });
    const description = parseOptionalString(payload?.description, "description");
    const priority = payload?.priority
      ? validateEnumValue(payload.priority, VALID_TASK_PRIORITIES, "priority")
      : "medium";
    const status = payload?.status
      ? validateEnumValue(payload.status, VALID_TASK_STATUSES, "status")
      : "todo";
    const due_date = parseOptionalDate(payload?.due_date, "due_date");

    await validateTaskReferences(project_id, { milestone_id, assigned_to });

    return taskModel.createTask({
      project_id,
      milestone_id: milestone_id ?? null,
      assigned_to: assigned_to ?? null,
      title,
      description: description ?? null,
      priority,
      status,
      due_date: due_date ?? null,
    });
  }

  async function editTask(id, payload, currentUser = null) {
    const existing = await taskModel.findTaskById(id);
    if (!existing) {
      throw new AppError("Task not found.", 404);
    }

    const project = await findProjectOrThrow(existing.project_id);

    let canFullManage = true;
    if (currentUser && !isAdmin(currentUser)) {
      let managesProject = false;
      if (isProjectManager(currentUser)) {
        const employee = await resolveEmployeeForUser(currentUser, {
          userModel,
          employeeModel,
        });
        managesProject = Boolean(
          employee && Number(project.manager_id) === Number(employee.id),
        );
      }

      if (!managesProject) {
        canFullManage = false;
        const isAssignee =
          existing.assigned_to !== null &&
          Number(existing.assigned_to) === Number(currentUser.id);
        if (!isAssignee) {
          throw new AppError(
            "You do not have permission to update this task.",
            403,
          );
        }
      }
    }

    if (!canFullManage) {
      const providedFields = Object.keys(payload || {}).filter(
        (key) => payload[key] !== undefined,
      );
      const nonStatusFields = providedFields.filter((key) => key !== "status");
      if (nonStatusFields.length > 0) {
        throw new AppError(
          "Task assignees can only update task status.",
          403,
        );
      }
      if (payload?.status === undefined) {
        throw new AppError("status is required.", 400);
      }
      const status = validateEnumValue(
        payload.status,
        VALID_TASK_STATUSES,
        "status",
      );
      return taskModel.updateTask(id, { status });
    }

    const updates = {};
    if (payload?.title !== undefined) {
      updates.title = parseRequiredString(payload.title, "title", {
        min: 2,
        max: 150,
      });
    }
    if (payload?.description !== undefined) {
      updates.description = parseOptionalString(payload.description, "description");
    }
    if (payload?.priority !== undefined) {
      updates.priority = validateEnumValue(
        payload.priority,
        VALID_TASK_PRIORITIES,
        "priority",
      );
    }
    if (payload?.status !== undefined) {
      updates.status = validateEnumValue(
        payload.status,
        VALID_TASK_STATUSES,
        "status",
      );
    }
    if (payload?.due_date !== undefined) {
      updates.due_date = parseOptionalDate(payload.due_date, "due_date");
    }
    if (payload?.milestone_id !== undefined) {
      updates.milestone_id = parseOptionalPositiveInt(
        payload.milestone_id,
        "milestone_id",
      );
    }
    if (payload?.assigned_to !== undefined) {
      updates.assigned_to = parseOptionalPositiveInt(
        payload.assigned_to,
        "assigned_to",
      );
    }

    await validateTaskReferences(existing.project_id, {
      milestone_id: updates.milestone_id,
      assigned_to: updates.assigned_to,
    });

    return taskModel.updateTask(id, updates);
  }

  async function removeTask(id, currentUser = null) {
    const existing = await taskModel.findTaskById(id);
    if (!existing) {
      throw new AppError("Task not found.", 404);
    }

    if (currentUser) {
      const project = await findProjectOrThrow(existing.project_id);
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    await taskModel.deleteTask(id);
  }

  return {
    listTasks,
    getTask,
    addTask,
    editTask,
    removeTask,
  };
}

export const {
  listTasks,
  getTask,
  addTask,
  editTask,
  removeTask,
} = createTaskService();
