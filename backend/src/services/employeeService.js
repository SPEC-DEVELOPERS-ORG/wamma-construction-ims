import * as defaultEmployeeModel from "../models/employeeModel.js";
import * as defaultDepartmentModel from "../models/departmentModel.js";
import * as defaultAssignmentModel from "../models/assignmentModel.js";
import * as defaultUserModel from "../models/userModel.js";
import { ROLES } from "../constants/roles.js";
import AppError from "../utils/AppError.js";
import { buildPaginationMeta, parsePaginationQuery } from "../utils/pagination.js";
import { normalizeRole } from "../utils/accessControl.js";
import {
  parseOptionalBooleanQuery,
  parseOptionalDate,
  parseOptionalPositiveInt,
  parseOptionalString,
  parsePositiveInt,
  parseRequiredDate,
  parseRequiredEmail,
  parseRequiredString,
  parseSearchQuery,
  validateEnumValue,
} from "../utils/validation.js";

export const VALID_EMPLOYEE_STATUSES = new Set(["active", "on_leave", "inactive"]);

export function createEmployeeService({
  employeeModel = defaultEmployeeModel,
  departmentModel = defaultDepartmentModel,
  assignmentModel = defaultAssignmentModel,
  userModel = defaultUserModel,
} = {}) {
  async function listEmployees(query = {}, currentUser = null) {
    const pagination = parsePaginationQuery(
      query,
      employeeModel.EMPLOYEE_SORT_FIELDS,
      "created_at",
      "desc",
    );

    const departmentId =
      query.departmentId !== undefined && query.departmentId !== ""
        ? parsePositiveInt(query.departmentId, "departmentId")
        : undefined;
    const status =
      query.status !== undefined && query.status !== ""
        ? validateEnumValue(query.status, VALID_EMPLOYEE_STATUSES, "status")
        : undefined;
    const search = parseSearchQuery(query.search);

    let scopedEmail;
    if (normalizeRole(currentUser) === ROLES.WORKER) {
      const userRecord = await userModel.findUserById(currentUser.id);
      if (userRecord && userRecord.is_active !== undefined && !userRecord.is_active) {
        throw new AppError("Account is unavailable.", 401);
      }
      if (!userRecord?.email) {
        return {
          items: [],
          pagination: buildPaginationMeta(0, pagination.page, pagination.limit),
        };
      }
      scopedEmail = userRecord.email;
    }

    return employeeModel.findAllEmployees({
      departmentId,
      status,
      search,
      email: scopedEmail,
      ...pagination,
    });
  }

  async function getEmployee(id, currentUser = null) {
    const employee = await employeeModel.findEmployeeById(id);
    if (!employee) {
      throw new AppError("Employee not found.", 404);
    }

    if (normalizeRole(currentUser) === ROLES.WORKER) {
      const userRecord = await userModel.findUserById(currentUser.id);
      if (userRecord && userRecord.is_active !== undefined && !userRecord.is_active) {
        throw new AppError("Account is unavailable.", 401);
      }
      if (
        !userRecord?.email ||
        !employee.email ||
        userRecord.email.toLowerCase() !== employee.email.toLowerCase()
      ) {
        throw new AppError(
          "Workers can only view their own employee record.",
          403,
        );
      }
    }

    return employee;
  }

  async function getEmployeeProjects(id, query = {}, currentUser = null) {
    await getEmployee(id, currentUser);
    const pagination = parsePaginationQuery(
      query,
      assignmentModel.ASSIGNMENT_SORT_FIELDS,
      "assigned_at",
      "desc",
    );
    const activeOnly = parseOptionalBooleanQuery(query.activeOnly, "activeOnly", true);
    return assignmentModel.findAssignmentsByEmployee(id, {
      activeOnly,
      ...pagination,
    });
  }

  async function addEmployee(payload) {
    const employee_code = parseRequiredString(
      payload?.employee_code,
      "employee_code",
      { max: 50 },
    );
    const full_name = parseRequiredString(payload?.full_name, "full_name", {
      min: 2,
      max: 180,
    });
    const email = parseRequiredEmail(payload?.email, "email", 255);
    const position = parseRequiredString(payload?.position, "position", {
      max: 100,
    });
    const hire_date = parseRequiredDate(payload?.hire_date, "hire_date");
    const phone = parseOptionalString(payload?.phone, "phone", { max: 40 });
    const department_id = parseOptionalPositiveInt(
      payload?.department_id,
      "department_id",
    );
    const status = payload?.status
      ? validateEnumValue(payload.status, VALID_EMPLOYEE_STATUSES, "status")
      : "active";

    if (department_id) {
      const dept = await departmentModel.findDepartmentById(department_id);
      if (!dept) {
        throw new AppError("Department not found.", 404);
      }
    }

    try {
      return await employeeModel.createEmployee({
        department_id: department_id ?? null,
        employee_code,
        full_name,
        email,
        position,
        phone: phone ?? null,
        hire_date,
        status,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Employee with this employee_code or email already exists.",
          409,
        );
      }
      throw err;
    }
  }

  async function editEmployee(id, payload) {
    await getEmployee(id);

    const updates = {};
    if (payload?.employee_code !== undefined) {
      updates.employee_code = parseRequiredString(
        payload.employee_code,
        "employee_code",
        { max: 50 },
      );
    }
    if (payload?.full_name !== undefined) {
      updates.full_name = parseRequiredString(payload.full_name, "full_name", {
        min: 2,
        max: 180,
      });
    }
    if (payload?.email !== undefined) {
      updates.email = parseRequiredEmail(payload.email, "email", 255);
    }
    if (payload?.position !== undefined) {
      updates.position = parseRequiredString(payload.position, "position", {
        max: 100,
      });
    }
    if (payload?.phone !== undefined) {
      updates.phone = parseOptionalString(payload.phone, "phone", { max: 40 });
    }
    if (payload?.hire_date !== undefined) {
      updates.hire_date = parseOptionalDate(payload.hire_date, "hire_date");
      if (!updates.hire_date) {
        throw new AppError("hire_date cannot be empty.", 400);
      }
    }
    if (payload?.status !== undefined) {
      updates.status = validateEnumValue(
        payload.status,
        VALID_EMPLOYEE_STATUSES,
        "status",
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

    try {
      return await employeeModel.updateEmployee(id, updates);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError(
          "Employee with this employee_code or email already exists.",
          409,
        );
      }
      throw err;
    }
  }

  async function removeEmployee(id) {
    const deleted = await employeeModel.deleteEmployee(id);
    if (!deleted) {
      throw new AppError("Employee not found.", 404);
    }
  }

  return {
    listEmployees,
    getEmployee,
    getEmployeeProjects,
    addEmployee,
    editEmployee,
    removeEmployee,
  };
}

export const {
  listEmployees,
  getEmployee,
  getEmployeeProjects,
  addEmployee,
  editEmployee,
  removeEmployee,
} = createEmployeeService();
