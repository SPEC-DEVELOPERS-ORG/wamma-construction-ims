import * as defaultDepartmentModel from "../models/departmentModel.js";
import AppError from "../utils/AppError.js";
import { parsePaginationQuery } from "../utils/pagination.js";
import {
  parseOptionalString,
  parseRequiredString,
  parseSearchQuery,
} from "../utils/validation.js";

export function createDepartmentService({
  departmentModel = defaultDepartmentModel,
} = {}) {
  async function listDepartments(query = {}) {
    const pagination = parsePaginationQuery(
      query,
      departmentModel.DEPARTMENT_SORT_FIELDS,
      "name",
      "asc",
    );
    const search = parseSearchQuery(query.search);
    return departmentModel.findAllDepartments({ search, ...pagination });
  }

  async function getDepartment(id) {
    const department = await departmentModel.findDepartmentById(id);
    if (!department) {
      throw new AppError("Department not found.", 404);
    }
    return department;
  }

  async function addDepartment(payload) {
    const name = parseRequiredString(payload?.name, "name", { max: 120 });
    const description = parseOptionalString(payload?.description, "description");

    try {
      return await departmentModel.createDepartment({
        name,
        description: description ?? null,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError("Department with this name already exists.", 409);
      }
      throw err;
    }
  }

  async function editDepartment(id, payload) {
    await getDepartment(id);

    const updates = {};
    if (payload?.name !== undefined) {
      updates.name = parseRequiredString(payload.name, "name", { max: 120 });
    }
    if (payload?.description !== undefined) {
      updates.description = parseOptionalString(payload.description, "description");
    }

    try {
      return await departmentModel.updateDepartment(id, updates);
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        throw new AppError("Department with this name already exists.", 409);
      }
      throw err;
    }
  }

  async function removeDepartment(id) {
    const deleted = await departmentModel.deleteDepartment(id);
    if (!deleted) {
      throw new AppError("Department not found.", 404);
    }
  }

  return {
    listDepartments,
    getDepartment,
    addDepartment,
    editDepartment,
    removeDepartment,
  };
}

export const {
  listDepartments,
  getDepartment,
  addDepartment,
  editDepartment,
  removeDepartment,
} = createDepartmentService();
