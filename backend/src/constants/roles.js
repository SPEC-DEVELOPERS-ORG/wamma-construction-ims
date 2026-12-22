export const ROLES = Object.freeze({
  ADMINISTRATOR: "administrator",
  PROJECT_MANAGER: "project_manager",
  ENGINEER: "engineer",
  WORKER: "worker",
});

export const DEFAULT_SELF_REGISTER_ROLE = ROLES.WORKER;

export const ROLE_DESCRIPTIONS = Object.freeze({
  [ROLES.ADMINISTRATOR]:
    "System administrator with full access to users, roles, and system configuration",
  [ROLES.PROJECT_MANAGER]:
    "Manages assigned projects, milestones, tasks, budgets, and request approvals",
  [ROLES.ENGINEER]:
    "Site or project engineer managing technical tasks, material requests, and documents",
  [ROLES.WORKER]:
    "Field worker / employee with access to own tasks, attendance, and basic requests",
});

/**
 * Role-Based Access Control (RBAC) permission matrix.
 * Keep aligned with docs/auth-user-role-requirements.md.
 */
export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMINISTRATOR]: Object.freeze(["*"]),
  [ROLES.PROJECT_MANAGER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "employees:read",
    "projects:manage",
    "projects:read",
    "assignments:manage",
    "assignments:read",
    "milestones:manage",
    "milestones:read",
    "tasks:manage",
    "tasks:read",
    "tasks:update_status",
    "attendance:manage",
    "attendance:read",
    "attendance:submit",
    "requests:submit",
    "requests:read",
    "requests:approve",
    "inventory:read",
    "inventory:submit",
    "inventory:manage",
    "finance:read",
    "finance:manage",
    "documents:read",
    "documents:upload",
    "documents:manage",
    "reports:read",
  ]),
  [ROLES.ENGINEER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "employees:read",
    "attendance:read",
    "attendance:submit",
    "projects:read",
    "assignments:read",
    "milestones:read",
    "tasks:read",
    "tasks:update_status",
    "requests:submit",
    "requests:read",
    "inventory:read",
    "inventory:submit",
    "documents:read",
    "documents:upload",
    "reports:read",
  ]),
  [ROLES.WORKER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "attendance:read",
    "attendance:submit",
    "projects:read",
    "assignments:read",
    "milestones:read",
    "tasks:read",
    "tasks:update_status",
    "requests:submit",
    "requests:read",
    "inventory:read",
    "documents:read",
  ]),
});

/**
 * Return the list of permission keys granted to a role name.
 */
export function getPermissionsForRole(roleName) {
  if (!roleName) return [];
  const normalized = String(roleName).trim().toLowerCase();
  return [...(ROLE_PERMISSIONS[normalized] || [])];
}

/**
 * Check whether a role holds a specific permission key.
 */
export function hasPermission(roleName, requiredPermission) {
  const permissions = getPermissionsForRole(roleName);
  if (permissions.includes("*")) return true;
  return permissions.includes(requiredPermission);
}
