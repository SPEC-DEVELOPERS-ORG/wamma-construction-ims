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
