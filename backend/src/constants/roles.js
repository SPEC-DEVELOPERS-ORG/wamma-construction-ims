export const ROLES = Object.freeze({
  ADMINISTRATOR: "administrator",
  PROJECT_MANAGER: "project_manager",
  DEPARTMENT_MANAGER: "department_manager",
  PROCUREMENT_OFFICER: "procurement_officer",
  STOREKEEPER: "storekeeper",
  FINANCE_OFFICER: "finance_officer",
  ENGINEER: "engineer",
  WORKER: "worker",
});

export const DEFAULT_SELF_REGISTER_ROLE = ROLES.WORKER;

export const ROLE_DESCRIPTIONS = Object.freeze({
  [ROLES.ADMINISTRATOR]:
    "System administrator with full access to users, roles, and system configuration",
  [ROLES.PROJECT_MANAGER]:
    "Manages assigned projects, milestones, tasks, budgets, and request approvals",
  [ROLES.DEPARTMENT_MANAGER]:
    "Reviews and approves pending material requests within the assigned company (cannot self-approve)",
  [ROLES.PROCUREMENT_OFFICER]:
    "Manages suppliers, purchase orders, and tracks approved material requests",
  [ROLES.STOREKEEPER]:
    "Manages materials, stock in/out/transfer movements, and low-stock alerts",
  [ROLES.FINANCE_OFFICER]:
    "Manages expenses, invoices, payments, and financial summaries",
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
  [ROLES.DEPARTMENT_MANAGER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "employees:read",
    "projects:read",
    "requests:submit",
    "requests:read",
    "requests:approve",
    "inventory:read",
    "documents:read",
    "documents:upload",
    "reports:read",
  ]),
  [ROLES.PROCUREMENT_OFFICER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "projects:read",
    "requests:read",
    "inventory:read",
    "inventory:manage",
    "documents:read",
    "documents:upload",
    "reports:read",
  ]),
  [ROLES.STOREKEEPER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "projects:read",
    "requests:read",
    "inventory:read",
    "inventory:manage",
    "documents:read",
    "reports:read",
  ]),
  [ROLES.FINANCE_OFFICER]: Object.freeze([
    "profile:read",
    "profile:update",
    "departments:read",
    "projects:read",
    "requests:read",
    "inventory:read",
    "finance:read",
    "finance:manage",
    "documents:read",
    "documents:upload",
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
