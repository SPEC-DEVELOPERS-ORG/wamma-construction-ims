import { ROLES } from "../constants/roles.js";
import AppError from "./AppError.js";

export function normalizeRole(user) {
  return user?.role ? String(user.role).trim().toLowerCase() : null;
}

export function isAdmin(user) {
  return normalizeRole(user) === ROLES.ADMINISTRATOR;
}

export function isProjectManager(user) {
  return normalizeRole(user) === ROLES.PROJECT_MANAGER;
}

export function isWorkerOrEngineer(user) {
  const role = normalizeRole(user);
  return role === ROLES.WORKER || role === ROLES.ENGINEER;
}

/**
 * Resolve the employee record linked to an authenticated user via shared email.
 */
export async function resolveEmployeeForUser(
  user,
  { userModel, employeeModel },
) {
  if (!user?.id) return null;
  const userRecord = await userModel.findUserById(user.id);
  if (!userRecord?.email) return null;
  return employeeModel.findEmployeeByEmail(userRecord.email);
}

/**
 * Verify whether an authenticated user can manage a specific project
 * (administrator or the project's assigned project_manager).
 */
export async function assertCanManageProject(
  user,
  project,
  { userModel, employeeModel },
) {
  if (isAdmin(user)) {
    return;
  }

  if (!isProjectManager(user)) {
    throw new AppError(
      "Only administrators or the project's assigned project manager can perform this action.",
      403,
    );
  }

  const employee = await resolveEmployeeForUser(user, {
    userModel,
    employeeModel,
  });

  if (!employee || Number(project.manager_id) !== Number(employee.id)) {
    throw new AppError(
      "You can only manage projects assigned to you as project manager.",
      403,
    );
  }
}

/**
 * Verify whether a user is actively assigned to a given project
 * (either as its manager or via an active project_assignments record).
 */
export async function isUserAssignedToProject(
  user,
  project,
  { userModel, employeeModel, assignmentModel },
) {
  if (isAdmin(user)) return true;

  const employee = await resolveEmployeeForUser(user, {
    userModel,
    employeeModel,
  });
  if (!employee) return false;

  if (Number(project.manager_id) === Number(employee.id)) {
    return true;
  }

  const assignment = await assignmentModel.findActiveAssignment(
    project.id,
    employee.id,
  );
  return Boolean(assignment);
}
