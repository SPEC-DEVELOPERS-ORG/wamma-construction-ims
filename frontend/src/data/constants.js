export const ROLES = Object.freeze({
  ADMINISTRATOR: 'administrator',
  PROJECT_MANAGER: 'project_manager',
  DEPARTMENT_MANAGER: 'department_manager',
  PROCUREMENT_OFFICER: 'procurement_officer',
  STOREKEEPER: 'storekeeper',
  FINANCE_OFFICER: 'finance_officer',
  ENGINEER: 'engineer',
  WORKER: 'worker',
});

export const ROLE_OPTIONS = Object.values(ROLES);

export const ROLE_LABELS = Object.freeze({
  administrator: 'Administrator',
  project_manager: 'Project Manager',
  department_manager: 'Department Manager',
  procurement_officer: 'Procurement Officer',
  storekeeper: 'Storekeeper',
  finance_officer: 'Finance Officer',
  engineer: 'Engineer',
  worker: 'Worker',
});

export const APPROVER_ROLES = Object.freeze([
  ROLES.ADMINISTRATOR,
  ROLES.PROJECT_MANAGER,
  ROLES.DEPARTMENT_MANAGER,
]);

export const RBAC_MATRIX = Object.freeze([
  { role: ROLES.ADMINISTRATOR, submit: true, approve: true, selfApprove: false, projects: true, inventory: true, procurement: true },
  { role: ROLES.PROJECT_MANAGER, submit: true, approve: true, selfApprove: false, projects: true, inventory: true, procurement: false },
  { role: ROLES.DEPARTMENT_MANAGER, submit: true, approve: true, selfApprove: false, projects: false, inventory: false, procurement: false },
  { role: ROLES.PROCUREMENT_OFFICER, submit: false, approve: false, selfApprove: false, projects: false, inventory: true, procurement: true },
  { role: ROLES.STOREKEEPER, submit: false, approve: false, selfApprove: false, projects: false, inventory: true, procurement: false },
  { role: ROLES.FINANCE_OFFICER, submit: false, approve: false, selfApprove: false, projects: false, inventory: false, procurement: false },
  { role: ROLES.ENGINEER, submit: true, approve: false, selfApprove: false, projects: false, inventory: true, procurement: false },
  { role: ROLES.WORKER, submit: true, approve: false, selfApprove: false, projects: false, inventory: false, procurement: false },
]);

export const PROJECT_STATUS_OPTIONS = ['planned', 'active', 'on_hold', 'completed', 'cancelled'];

export const MOVEMENT_TYPES = Object.freeze({
  in: 'Stock In',
  out: 'Stock Out',
  transfer: 'Transfer',
  adjustment: 'Adjustment',
});

export const PURCHASE_ORDER_STATUSES = ['created', 'confirmed', 'delivered', 'cancelled'];

export const PO_ALLOWED_TRANSITIONS = Object.freeze({
  created: ['confirmed', 'cancelled'],
  confirmed: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
});

export const MATERIAL_REQUEST_STATUSES = ['pending', 'approved', 'rejected'];

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late', 'leave'];

export const EXPENSE_STATUSES = ['pending', 'approved', 'rejected', 'paid'];

export const INVOICE_STATUSES = ['draft', 'issued', 'paid', 'overdue', 'cancelled'];

export const MATERIAL_CATEGORIES = [
  'Cement & Concrete',
  'Steel & Rebar',
  'Aggregates',
  'Formwork & Timber',
  'Drainage & Piping',
  'Finishing',
  'Safety & Scaffolding',
];

export const MATERIAL_UNITS = ['bags', 'tons', 'kg', 'pieces', 'm³', 'm²', 'meters', 'liters', 'boxes'];

export function titleCase(value) {
  return value ? String(value).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—';
}

export function roleLabel(role) {
  const key = String(role || '').toLowerCase();
  return ROLE_LABELS[key] || titleCase(key);
}
