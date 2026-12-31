import * as defaultProjectModel from "../models/projectModel.js";
import * as defaultDepartmentModel from "../models/departmentModel.js";
import * as defaultEmployeeModel from "../models/employeeModel.js";
import * as defaultAssignmentModel from "../models/assignmentModel.js";
import * as defaultUserModel from "../models/userModel.js";
import AppError from "../utils/AppError.js";
import { buildPaginationMeta, parsePaginationQuery } from "../utils/pagination.js";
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
  parseOptionalBooleanQuery,
  parseOptionalDate,
  parseOptionalPositiveInt,
  parseOptionalString,
  parsePositiveInt,
  parseRequiredString,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";

export const VALID_PROJECT_STATUSES = new Set([
  "planned",
  "active",
  "on_hold",
  "completed",
  "cancelled",
]);

function assertValidProjectDates(startDate, plannedEndDate, actualEndDate = null) {
  assertDateOrder(startDate, plannedEndDate, "start_date", "planned_end_date");
  assertDateOrder(startDate, actualEndDate, "start_date", "actual_end_date");
}

export function createProjectService({
  projectModel = defaultProjectModel,
  departmentModel = defaultDepartmentModel,
  employeeModel = defaultEmployeeModel,
  assignmentModel = defaultAssignmentModel,
  userModel = defaultUserModel,
} = {}) {
  function getCompanyScopeId(currentUser) {
    if (!currentUser?.companyId) return null;
    return parsePositiveInt(currentUser.companyId, "companyId");
  }

  async function findProjectOrThrow(id, currentUser = null) {
    const companyId = getCompanyScopeId(currentUser);
    const project =
      companyId && typeof projectModel.findProjectByIdForCompany === "function"
        ? await projectModel.findProjectByIdForCompany(id, companyId)
        : await projectModel.findProjectById(id);

    if (!project) {
      throw new AppError("Project not found.", 404);
    }
    if (
      companyId &&
      project.company_id !== null &&
      project.company_id !== undefined &&
      Number(project.company_id) !== companyId
    ) {
      throw new AppError("Project not found.", 404);
    }
    return project;
  }

  async function listProjects(query = {}, currentUser = null) {
    const pagination = parsePaginationQuery(
      query,
      projectModel.PROJECT_SORT_FIELDS,
      "created_at",
      "desc",
    );

    const companyId = getCompanyScopeId(currentUser) ?? undefined;
    const departmentId =
      query.departmentId !== undefined && query.departmentId !== ""
        ? parsePositiveInt(query.departmentId, "departmentId")
        : undefined;
    const managerId =
      query.managerId !== undefined && query.managerId !== ""
        ? parsePositiveInt(query.managerId, "managerId")
        : undefined;
    const status =
      query.status !== undefined && query.status !== ""
        ? validateEnumValue(query.status, VALID_PROJECT_STATUSES, "status")
        : undefined;
    const search = parseSearchQuery(query.search);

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

    return projectModel.findAllProjects({
      companyId,
      departmentId,
      status,
      managerId,
      search,
      assignedEmployeeId,
      ...pagination,
    });
  }

  async function getProject(id, currentUser = null) {
    const project = await findProjectOrThrow(id, currentUser);

    if (currentUser && !isAdmin(currentUser)) {
      const allowed = await isUserAssignedToProject(currentUser, project, {
        userModel,
        employeeModel,
        assignmentModel,
      });
      if (!allowed) {
        throw new AppError(
          "You do not have access to this project.",
          403,
        );
      }
    }

    return project;
  }

  async function addProject(payload, currentUser = null) {
    const project_code = parseRequiredString(
      payload?.project_code,
      "project_code",
      { max: 50 },
    );
    const name = parseRequiredString(payload?.name, "name", {
      min: 2,
      max: 180,
    });
    const description = parseOptionalString(payload?.description, "description");
    const site_location = parseOptionalString(
      payload?.site_location,
      "site_location",
      { max: 255 },
    );
    const client_name = parseOptionalString(payload?.client_name, "client_name", {
      max: 160,
    });
    const department_id = parseOptionalPositiveInt(
      payload?.department_id,
      "department_id",
    );
    let manager_id = parseOptionalPositiveInt(payload?.manager_id, "manager_id");
    const start_date = parseOptionalDate(payload?.start_date, "start_date");
    const planned_end_date = parseOptionalDate(
      payload?.planned_end_date,
      "planned_end_date",
    );
    const actual_end_date = parseOptionalDate(
      payload?.actual_end_date,
      "actual_end_date",
    );
    const budget_estimate =
      payload?.budget_estimate !== undefined && payload?.budget_estimate !== ""
        ? parseNumberInRange(payload.budget_estimate, "budget_estimate", { min: 0 })
        : 0;
    const status = payload?.status
      ? validateEnumValue(payload.status, VALID_PROJECT_STATUSES, "status")
      : "planned";

    assertValidProjectDates(start_date, planned_end_date, actual_end_date);

    if (currentUser && !isAdmin(currentUser)) {
      if (!isProjectManager(currentUser)) {
        throw new AppError(
          "Only administrators or project managers can create projects.",
          403,
        );
      }
      const pmEmployee = await resolveEmployeeForUser(currentUser, {
        userModel,
        employeeModel,
      });
      if (!pmEmployee) {
        throw new AppError(
          "Your project manager account is not linked to an employee record.",
          403,
        );
      }
      if (manager_id !== undefined && manager_id !== null && Number(manager_id) !== Number(pmEmployee.id)) {
        throw new AppError(
          "Project managers can only create projects assigned to themselves as manager.",
          403,
        );
      }
      manager_id = pmEmployee.id;
    }

    if (department_id) {
      const dept = await departmentModel.findDepartmentById(department_id);
      if (!dept) {
        throw new AppError("Department not found.", 404);
      }
    }
    if (manager_id) {
      const manager = await employeeModel.findEmployeeById(manager_id);
      if (!manager) {
        throw new AppError("Manager employee not found.", 404);
      }
    }

    const company_id =
      getCompanyScopeId(currentUser) ??
      parseOptionalPositiveInt(payload?.company_id, "company_id") ??
      null;

    try {
      return await projectModel.createProject({
        company_id,
        department_id: department_id ?? null,
        project_code,
        name,
        description: description ?? null,
        site_location: site_location ?? null,
        client_name: client_name ?? null,
        manager_id: manager_id ?? null,
        start_date: start_date ?? null,
        planned_end_date: planned_end_date ?? null,
        actual_end_date: actual_end_date ?? null,
        budget_estimate,
        status,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Project with this project_code already exists.",
          409,
        );
      }
      throw err;
    }
  }

  async function editProject(id, payload, currentUser = null) {
    const existing = await findProjectOrThrow(id, currentUser);

    if (currentUser) {
      await assertCanManageProject(currentUser, existing, {
        userModel,
        employeeModel,
      });
    }

    const updates = {};
    if (payload?.project_code !== undefined) {
      updates.project_code = parseRequiredString(
        payload.project_code,
        "project_code",
        { max: 50 },
      );
    }
    if (payload?.name !== undefined) {
      updates.name = parseRequiredString(payload.name, "name", {
        min: 2,
        max: 180,
      });
    }
    if (payload?.description !== undefined) {
      updates.description = parseOptionalString(payload.description, "description");
    }
    if (payload?.site_location !== undefined) {
      updates.site_location = parseOptionalString(
        payload.site_location,
        "site_location",
        { max: 255 },
      );
    }
    if (payload?.client_name !== undefined) {
      updates.client_name = parseOptionalString(
        payload.client_name,
        "client_name",
        { max: 160 },
      );
    }
    if (payload?.status !== undefined) {
      updates.status = validateEnumValue(
        payload.status,
        VALID_PROJECT_STATUSES,
        "status",
      );
    }
    if (payload?.budget_estimate !== undefined) {
      updates.budget_estimate = parseNumberInRange(
        payload.budget_estimate,
        "budget_estimate",
        { min: 0 },
      );
    }
    if (payload?.start_date !== undefined) {
      updates.start_date = parseOptionalDate(payload.start_date, "start_date");
    }
    if (payload?.planned_end_date !== undefined) {
      updates.planned_end_date = parseOptionalDate(
        payload.planned_end_date,
        "planned_end_date",
      );
    }
    if (payload?.actual_end_date !== undefined) {
      updates.actual_end_date = parseOptionalDate(
        payload.actual_end_date,
        "actual_end_date",
      );
    }
    if (payload?.department_id !== undefined) {
      updates.department_id = parseOptionalPositiveInt(
        payload.department_id,
        "department_id",
      );
      if (updates.department_id) {
        const dept = await departmentModel.findDepartmentById(
          updates.department_id,
        );
        if (!dept) {
          throw new AppError("Department not found.", 404);
        }
      }
    }
    if (payload?.manager_id !== undefined) {
      const nextManagerId = parseOptionalPositiveInt(
        payload.manager_id,
        "manager_id",
      );
      const existingManagerId =
        existing.manager_id !== null && existing.manager_id !== undefined
          ? Number(existing.manager_id)
          : null;
      if (
        currentUser &&
        !isAdmin(currentUser) &&
        nextManagerId !== existingManagerId
      ) {
        throw new AppError(
          "Only administrators can reassign a project's manager.",
          403,
        );
      }
      updates.manager_id = nextManagerId;
      if (updates.manager_id) {
        const manager = await employeeModel.findEmployeeById(updates.manager_id);
        if (!manager) {
          throw new AppError("Manager employee not found.", 404);
        }
      }
    }

    const effectiveStart =
      updates.start_date !== undefined ? updates.start_date : existing.start_date;
    const effectiveEnd =
      updates.planned_end_date !== undefined
        ? updates.planned_end_date
        : existing.planned_end_date;
    const effectiveActualEnd =
      updates.actual_end_date !== undefined
        ? updates.actual_end_date
        : existing.actual_end_date;
    assertValidProjectDates(effectiveStart, effectiveEnd, effectiveActualEnd);

    try {
      return await projectModel.updateProject(id, updates);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Project with this project_code already exists.",
          409,
        );
      }
      throw err;
    }
  }

  async function removeProject(id, currentUser = null) {
    if (currentUser && !isAdmin(currentUser)) {
      throw new AppError("Only administrators can delete projects.", 403);
    }
    await findProjectOrThrow(id, currentUser);
    const deleted = await projectModel.deleteProject(id);
    if (!deleted) {
      throw new AppError("Project not found.", 404);
    }
  }

  async function listProjectAssignments(
    projectId,
    query = {},
    currentUser = null,
  ) {
    await getProject(projectId, currentUser);
    const pagination = parsePaginationQuery(
      query,
      assignmentModel.ASSIGNMENT_SORT_FIELDS,
      "assigned_at",
      "desc",
    );
    const activeOnly = parseOptionalBooleanQuery(query.activeOnly, "activeOnly", true);
    const projectRole = parseSearchQuery(query.projectRole, "projectRole", { max: 80 });
    const search = parseSearchQuery(query.search);

    return assignmentModel.findAssignmentsByProject(projectId, {
      activeOnly,
      projectRole,
      search,
      ...pagination,
    });
  }

  async function assignEmployee(projectId, payload, currentUser = null) {
    const project = await findProjectOrThrow(projectId, currentUser);
    if (currentUser) {
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    const employee_id = parsePositiveInt(payload?.employee_id, "employee_id");
    const project_role =
      payload?.project_role !== undefined
        ? parseRequiredString(payload.project_role, "project_role", { max: 80 })
        : "member";

    const employee = await employeeModel.findEmployeeById(employee_id);
    if (!employee) {
      throw new AppError("Employee not found.", 404);
    }

    return assignmentModel.assignEmployeeToProject({
      project_id: projectId,
      employee_id,
      project_role,
    });
  }

  async function editProjectAssignment(
    projectId,
    employeeId,
    payload,
    currentUser = null,
  ) {
    const project = await findProjectOrThrow(projectId, currentUser);
    if (currentUser) {
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    const project_role = parseRequiredString(
      payload?.project_role,
      "project_role",
      { max: 80 },
    );

    const updated = await assignmentModel.updateAssignmentRole(
      projectId,
      employeeId,
      project_role,
    );
    if (!updated) {
      throw new AppError(
        "Active assignment not found for this project and employee.",
        404,
      );
    }
    return updated;
  }

  async function unassignEmployee(projectId, employeeId, currentUser = null) {
    const project = await findProjectOrThrow(projectId, currentUser);
    if (currentUser) {
      await assertCanManageProject(currentUser, project, {
        userModel,
        employeeModel,
      });
    }

    const removed = await assignmentModel.removeEmployeeFromProject(
      projectId,
      employeeId,
    );
    if (!removed) {
      throw new AppError(
        "Active assignment not found for this project and employee.",
        404,
      );
    }
  }

  return {
    listProjects,
    getProject,
    addProject,
    editProject,
    removeProject,
    listProjectAssignments,
    assignEmployee,
    editProjectAssignment,
    unassignEmployee,
  };
}

export const {
  listProjects,
  getProject,
  addProject,
  editProject,
  removeProject,
  listProjectAssignments,
  assignEmployee,
  editProjectAssignment,
  unassignEmployee,
} = createProjectService();
