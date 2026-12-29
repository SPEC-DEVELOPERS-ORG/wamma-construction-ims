import { MOVEMENT_TYPES, titleCase } from '../data/constants';

export const responseData = (res) => res?.data?.data;

export function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toDateInput(value) {
  if (!value) return '';
  const str = String(value);
  // Keep date-only fields stable for <input type="date"> regardless of local offset.
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function normalizeProject(project, progressByProject = new Map()) {
  return {
    ...project,
    project_code: project.project_code || '',
    name: project.name || '',
    client_name: project.client_name || '',
    department_name: project.department_name || '',
    manager_name: project.manager_name || '',
    site_location: project.site_location || '',
    start_date: toDateInput(project.start_date),
    planned_end_date: toDateInput(project.planned_end_date),
    budget_estimate: toNumber(project.budget_estimate),
    status: project.status || 'planned',
    progress: progressByProject.has(String(project.id))
      ? Math.round(progressByProject.get(String(project.id)))
      : null,
  };
}

export function normalizeUser(user, employeesByEmail = new Map(), departmentsById = new Map()) {
  const employee = employeesByEmail.get(String(user.email || '').toLowerCase());
  const departmentId = employee?.department_id;
  const role = String(user.role || '').toLowerCase();
  return {
    ...user,
    id: user.id,
    fullName: user.fullName || employee?.full_name || '',
    email: user.email || '',
    phone: user.phone || employee?.phone || '',
    role,
    isActive: Boolean(user.isActive),
    status: user.isActive ? 'active' : 'inactive',
    department:
      employee?.department_name ||
      (departmentId ? departmentsById.get(String(departmentId))?.name : '') ||
      '—',
    position: employee?.position || '—',
    joinedDate: employee?.hire_date || user.createdAt || '',
    employeeId: employee?.id ?? null,
  };
}

export function normalizeDepartment(department) {
  return {
    ...department,
    name: department.name || '',
    description: department.description || '',
  };
}

export function normalizeMaterial(material) {
  return {
    ...material,
    sku: material.sku || '',
    name: material.name || '',
    category: material.category || '',
    unit: material.unit || '',
    quantity: toNumber(material.quantity_in_stock),
    reorderLevel: toNumber(material.reorder_level),
    unitCost: toNumber(material.unit_cost),
    supplier: material.supplier_name || '—',
  };
}

export function normalizeMovement(movement, materialsById = new Map()) {
  const typeKey = String(movement.movement_type || '').toLowerCase();
  const material = materialsById.get(String(movement.material_id));
  const warehouse =
    movement.from_project_name && movement.to_project_name
      ? `${movement.from_project_name} → ${movement.to_project_name}`
      : movement.project_name ||
        movement.to_project_name ||
        movement.from_project_name ||
        '—';
  return {
    ...movement,
    id: movement.id,
    materialName:
      movement.material_name ||
      material?.name ||
      (material ? `${material.sku} · ${material.name}` : null) ||
      `Material #${movement.material_id}`,
    unit: movement.unit || material?.unit || '',
    type: MOVEMENT_TYPES[typeKey] || titleCase(typeKey),
    rawType: typeKey,
    quantity: toNumber(movement.quantity),
    warehouse,
    reference: movement.reference || '—',
    performedBy:
      movement.performed_by_name ||
      (movement.performed_by ? `User #${movement.performed_by}` : '—'),
    timestamp: movement.occurred_at,
  };
}

export function normalizeSupplier(supplier) {
  return {
    ...supplier,
    name: supplier.name || '',
    contact: supplier.contact_person || '',
    phone: supplier.phone || '',
    email: supplier.email || '',
    location: supplier.address || '',
  };
}

export function normalizePurchaseOrder(po, projectsById = new Map(), requestsById = new Map()) {
  const request = requestsById.get(String(po.request_id));
  const project = request
    ? projectsById.get(String(request.project_id))
    : null;
  return {
    ...po,
    id: `PO-${po.id}`,
    numericId: po.id,
    supplier: po.supplier_name || '',
    supplier_id: po.supplier_id,
    project: project?.name || '—',
    requestId: po.request_id ? `MR-${po.request_id}` : '',
    rawRequestId: po.request_id,
    date: po.order_date || '',
    amount: toNumber(po.total_amount),
    status: titleCase(po.status),
    rawStatus: po.status,
  };
}

export function normalizeMaterialRequest(
  request,
  {
    usersById = new Map(),
    projectsById = new Map(),
    materialsById = new Map(),
    detail = null,
  } = {}
) {
  const full = detail || request;
  const items = Array.isArray(full.items) ? full.items : [];
  const itemsSummary = items.length
    ? items
        .map(
          (item) =>
            `${item.quantity_requested} ${item.unit || ''} ${item.material_name || item.sku || ''}`.trim()
        )
        .join(', ')
    : '—';
  const estimatedCost = items.reduce(
    (sum, item) =>
      sum + toNumber(item.quantity_requested) * toNumber(materialsById.get(String(item.material_id))?.unit_cost),
    0
  );
  const requester = usersById.get(String(request.requested_by));
  const reviewer = usersById.get(String(request.reviewed_by));
  const project = projectsById.get(String(request.project_id));

  return {
    ...request,
    id: `MR-${request.id}`,
    numericId: request.id,
    project: request.project_name || project?.name || '—',
    project_id: request.project_id,
    requester: requester?.fullName || `User #${request.requested_by}`,
    role: requester?.role || '',
    priority: request.needed_by ? `Due ${request.needed_by}` : 'Standard',
    itemsSummary,
    estimatedCost,
    description: request.notes || 'No description provided.',
    status: titleCase(request.status),
    rawStatus: request.status,
    decidedBy: reviewer?.fullName || (request.reviewed_by ? `User #${request.reviewed_by}` : ''),
    decidedAt: request.reviewed_at,
    comment: request.review_comment,
    createdAt: request.created_at,
    items,
  };
}

export function normalizeExpense(expense) {
  return {
    ...expense,
    id: `EXP-${expense.id}`,
    numericId: expense.id,
    kind: 'expense',
    type: 'Expense',
    category: expense.category || '',
    project: expense.project_name || '—',
    project_id: expense.project_id,
    description: expense.description || '',
    amount: toNumber(expense.amount),
    date: expense.expense_date || '',
    status: titleCase(expense.status),
    rawStatus: expense.status,
  };
}

export function normalizeInvoice(invoice) {
  return {
    ...invoice,
    id: `INV-${invoice.id}`,
    numericId: invoice.id,
    kind: 'invoice',
    type: 'Income',
    category: 'Invoice',
    project: invoice.project_name || '—',
    project_id: invoice.project_id,
    description: invoice.invoice_number || `Invoice #${invoice.id}`,
    amount: toNumber(invoice.amount),
    date: invoice.issue_date || '',
    status: titleCase(invoice.status),
    rawStatus: invoice.status,
  };
}

export function normalizeAttendance(record, usersById = new Map()) {
  return {
    ...record,
    id: record.id,
    employeeId: record.user_id,
    employeeName: record.user_name || usersById.get(String(record.user_id))?.fullName || `User #${record.user_id}`,
    project: record.project_name || '—',
    date: record.work_date,
    hoursWorked: toNumber(record.hours_worked),
    notes: record.notes || '—',
    project_id: record.project_id,
    status: titleCase(record.status),
    rawStatus: record.status,
  };
}
