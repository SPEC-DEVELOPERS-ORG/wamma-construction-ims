import * as defaultMilestoneModel from "../models/milestoneModel.js";
import * as defaultProjectModel from "../models/projectModel.js";
import * as defaultEmployeeModel from "../models/employeeModel.js";
import * as defaultAssignmentModel from "../models/assignmentModel.js";
import * as defaultUserModel from "../models/userModel.js";
import AppError from "../utils/AppError.js";
import { buildPaginationMeta, parsePaginationQuery } from "../utils/pagination.js";
import {
  assertCanManageProject,
  isAdmin,
  isUserAssignedToProject,
  resolveEmployeeForUser,
} from "../utils/accessControl.js";
import {
  assertDateOrder,
  parseNumberInRange,
  parseOptionalDate,
  parseOptionalString,
  parsePositiveInt,
  parseRequiredString,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";

export const VALID_MILESTONE_STATUSES = new Set([
  "pending",
  "in_progress",
  "completed",
  "delayed",
]);

export function createMilestoneService({
  milestoneModel = defaultMilestoneModel,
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

  async function listMilestones(query = {}, currentUser = null) {
    const pagination = parsePaginationQuery(
      query,
      milestoneModel.MILESTONE_SORT_FIELDS,
      "due_date",
      "asc",
    );

    const projectId =
      query.projectId !== undefined && query.projectId !== ""
        ? parsePositiveInt(query.projectId, "projectId")
        : undefined;
    const status =
      query.status !== undefined && query.status !== ""
        ? validateEnumValue(query.status, VALID_MILESTONE_STATUSES, "status")
        : undefined;
    const dueBefore = parseOptionalDate(query.dueBefore, "dueBefore");
    const dueAfter = parseOptionalDate(query.dueAfter, "dueAfter");
    assertDateOrder(dueAfter, dueBefore, "dueAfter", "dueBefore");
    const search = parseSearchQuery(query.search);

    if (projectId) {
      const project = await findProjectOrThrow(projectId);
      if (currentUser && !isAdmin(currentUser)) {
        const allowed = await isUserAssignedToProject(currentUser, project, {
          userModel,
          employeeModel,
          assignmentModel,
        });
        if (!allowed) {
          throw new AppError("You do not have access to this project's milestones.", 403);
        }
      }
    }

    let assignedEmployeeId;
    if (currentUser && !isAdmin(currentUser)) {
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
      assignedEmployeeId = employee.id;
    }

    return milestoneModel.findAllMilestones({
      projectId,
      status,
      dueBefore,
      dueAfter,
      search,
      assignedEmployeeId,
      ...pagination,
    });
  }

  async function getMilestone(id, currentUser = null) {
    const milestone = await milestoneModel.findMilestoneById(id);
    if (!milestone) {
      throw new AppError("Milestone not found.", 404);
    }

    if (currentUser && !isAdmin(currentUser)) {
      const project = await findProjectOrThrow(milestone.project_id);
      const allowed = await isUserAssignedToProject(currentUser, project, {
        userModel,
        employeeModel,
        assignmentModel,
      });
      if (!allowed) {
        throw new AppError("You do not have access to this milestone.", 403);
      }
    }

    return milestone;
  }

  async function addMilestone(payload, currentUser = null) {
    const project_id = parsePositiveInt(payload?.project_id, "project_id");
    const project = await findProjectOrThrow(project_id);

    if (currentUser) {
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    const title = parseRequiredString(payload?.title, "title", {
      min: 2,
      max: 150,
    });
    const description = parseOptionalString(payload?.description, "description");
    const due_date = parseOptionalDate(payload?.due_date, "due_date");
    const status = payload?.status
      ? validateEnumValue(payload.status, VALID_MILESTONE_STATUSES, "status")
      : "pending";
    const progress_percent =
      payload?.progress_percent !== undefined && payload?.progress_percent !== ""
        ? parseNumberInRange(payload.progress_percent, "progress_percent", {
            min: 0,
            max: 100,
            integer: true,
          })
        : 0;

    return milestoneModel.createMilestone({
      project_id,
      title,
      description: description ?? null,
      due_date: due_date ?? null,
      status,
      progress_percent,
    });
  }

  async function editMilestone(id, payload, currentUser = null) {
    const existing = await milestoneModel.findMilestoneById(id);
    if (!existing) {
      throw new AppError("Milestone not found.", 404);
    }

    if (currentUser) {
      const project = await findProjectOrThrow(existing.project_id);
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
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
    if (payload?.due_date !== undefined) {
      updates.due_date = parseOptionalDate(payload.due_date, "due_date");
    }
    if (payload?.status !== undefined) {
      updates.status = validateEnumValue(
        payload.status,
        VALID_MILESTONE_STATUSES,
        "status",
      );
    }
    if (payload?.progress_percent !== undefined) {
      updates.progress_percent = parseNumberInRange(
        payload.progress_percent,
        "progress_percent",
        { min: 0, max: 100, integer: true },
      );
    }

    return milestoneModel.updateMilestone(id, updates);
  }

  async function removeMilestone(id, currentUser = null) {
    const existing = await milestoneModel.findMilestoneById(id);
    if (!existing) {
      throw new AppError("Milestone not found.", 404);
    }

    if (currentUser) {
      const project = await findProjectOrThrow(existing.project_id);
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    await milestoneModel.deleteMilestone(id);
  }

  return {
    listMilestones,
    getMilestone,
    addMilestone,
    editMilestone,
    removeMilestone,
  };
}

export const {
  listMilestones,
  getMilestone,
  addMilestone,
  editMilestone,
  removeMilestone,
} = createMilestoneService();
