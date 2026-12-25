import { INITIAL_REQUESTS, MOCK_PROJECTS } from '../data/mockRequests';

export const REQUEST_STATUSES = ['All', 'Pending', 'Approved', 'Rejected'];

/**
 * Returns projects belonging strictly to the active tenant's company_id.
 */
export function getProjectsByCompany(companyId, projectsList = MOCK_PROJECTS) {
  if (!companyId) return [];
  return projectsList.filter((project) => project.company_id === companyId);
}

/**
 * Returns initial mock requests seeded for local state.
 */
export function getInitialRequests() {
  return INITIAL_REQUESTS.map((req) => ({
    ...req,
    items: req.items.map((item) => ({ ...item })),
  }));
}

/**
 * Filters requests by tenant company_id and optional status/priority/project, with sorting.
 */
export function filterRequestsByCompany(
  requests,
  companyId,
  statusFilter = 'All',
  options = {}
) {
  if (!companyId) return [];

  const { priorityFilter = 'All', projectFilter = 'All', sortBy = 'newest' } = options;

  const priorityRank = { Critical: 3, Urgent: 2, Normal: 1 };

  return requests
    .filter((req) => req.company_id === companyId)
    .filter((req) => statusFilter === 'All' || req.status === statusFilter)
    .filter((req) => priorityFilter === 'All' || (req.priority || 'Normal') === priorityFilter)
    .filter((req) => projectFilter === 'All' || req.project_id === projectFilter)
    .sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
      if (sortBy === 'priority') {
        const diff = (priorityRank[b.priority] || 1) - (priorityRank[a.priority] || 1);
        if (diff !== 0) return diff;
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });
}

/**
 * Computes per-status counts scoped strictly to the active tenant's company_id.
 */
export function getRequestCountsByCompany(requests, companyId) {
  const tenantRequests = requests.filter((req) => req.company_id === companyId);
  return {
    All: tenantRequests.length,
    Pending: tenantRequests.filter((r) => r.status === 'Pending').length,
    Approved: tenantRequests.filter((r) => r.status === 'Approved').length,
    Rejected: tenantRequests.filter((r) => r.status === 'Rejected').length,
  };
}

/**
 * Estimates total monetary value of a material request's line items.
 */
export function getRequestEstimatedValue(request) {
  if (!request?.items?.length) return 0;
  return request.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0
  );
}

/**
 * Generates a sequential material request ID (e.g., MR-2026-006).
 */
function generateRequestId(existingRequests) {
  const year = new Date().getFullYear();
  const numericSuffixes = existingRequests
    .map((req) => {
      const match = req.id.match(/(\d+)$/);
      return match ? Number.parseInt(match[1], 10) : 0;
    })
    .filter((n) => Number.isFinite(n) && n < 900);

  const nextNum = (numericSuffixes.length > 0 ? Math.max(...numericSuffixes) : 0) + 1;
  return `MR-${year}-${String(nextNum).padStart(3, '0')}`;
}

/**
 * Creates a new Pending material request scoped to the current user and company.
 */
export function createMaterialRequest({
  existingRequests,
  availableProjects = MOCK_PROJECTS,
  currentUser,
  projectId,
  description,
  priority = 'Normal',
  neededBy = '',
  items,
}) {
  if (!currentUser?.company_id) {
    throw new Error('Active user company context is required.');
  }

  const companyProjects = getProjectsByCompany(currentUser.company_id, availableProjects);
  const selectedProject = companyProjects.find((p) => p.id === projectId);
  if (!selectedProject) {
    throw new Error('Selected project does not belong to your company.');
  }

  const trimmedDescription = description.trim();
  if (!trimmedDescription) {
    throw new Error('Please provide a purpose or site notes for this request.');
  }

  const cleanedItems = items
    .map((item, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      materialName: item.materialName.trim(),
      quantity: Number(item.quantity),
      unit: item.unit.trim(),
      unitCost: Number(item.unitCost) > 0 ? Number(item.unitCost) : 0,
    }))
    .filter((item) => item.materialName && item.quantity > 0 && item.unit);

  if (cleanedItems.length === 0) {
    throw new Error('Add at least one valid material line item with quantity greater than 0.');
  }

  return {
    id: generateRequestId(existingRequests),
    company_id: currentUser.company_id,
    project_id: selectedProject.id,
    project_name: selectedProject.name,
    requester_id: currentUser.id,
    requester_name: currentUser.name,
    requester_role: currentUser.role,
    priority,
    needed_by: neededBy || null,
    description: trimmedDescription,
    items: cleanedItems,
    status: 'Pending',
    created_at: new Date().toISOString(),
    decided_by: null,
    decided_by_name: null,
    decided_at: null,
    comment: null,
  };
}

/**
 * Applies an Approve or Reject decision while enforcing WCIMS business rules:
 * - Tenant isolation: request must belong to currentUser.company_id
 * - Final state immutability (BR-08): only Pending requests can transition
 * - Role check (BR-01): user must have approval permission
 * - Restricted self-approval (BR-09): requester cannot decide their own request
 */
export function decideMaterialRequest({
  requests,
  requestId,
  decision,
  comment = '',
  currentUser,
}) {
  if (decision !== 'Approved' && decision !== 'Rejected') {
    throw new Error('Invalid decision. Must be Approved or Rejected.');
  }

  if (!currentUser?.canApprove) {
    throw new Error('Only authorized managers can approve or reject material requests.');
  }

  const target = requests.find((req) => req.id === requestId);
  if (!target) {
    throw new Error('Material request not found.');
  }

  if (target.company_id !== currentUser.company_id) {
    throw new Error('Access denied: request belongs to another tenant.');
  }

  if (target.status !== 'Pending') {
    throw new Error(`Request ${target.id} is already ${target.status} and cannot be modified.`);
  }

  if (target.requester_id === currentUser.id) {
    throw new Error('Restricted Self-Approval: you cannot approve or reject your own request.');
  }

  const decidedAt = new Date().toISOString();
  const trimmedComment = comment.trim();

  return requests.map((req) =>
    req.id === requestId
      ? {
          ...req,
          status: decision,
          decided_by: currentUser.id,
          decided_by_name: `${currentUser.name} (${currentUser.role})`,
          decided_at: decidedAt,
          comment: trimmedComment || null,
        }
      : req
  );
}

/**
 * Exports filtered material requests to a downloadable CSV file.
 */
export function exportRequestsToCSV(requests) {
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const headers = [
    'Request ID',
    'Status',
    'Priority',
    'Project',
    'Requester',
    'Role',
    'Needed By',
    'Items Summary',
    'Estimated Value (ETB)',
    'Submitted At',
    'Decided By',
    'Decision Comment',
  ];

  const rows = requests.map((r) => [
    r.id,
    r.status,
    r.priority || 'Normal',
    r.project_name,
    r.requester_name,
    r.requester_role,
    r.needed_by || '',
    r.items.map((i) => `${i.materialName} (${i.quantity} ${i.unit})`).join('; '),
    getRequestEstimatedValue(r),
    r.created_at,
    r.decided_by_name || '',
    r.comment || '',
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `wamma-material-requests-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatCurrency(amount, currency = 'ETB') {
  const num = Number(amount) || 0;
  return `${currency} ${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStockStatus(material) {
  if (Number(material.quantity) <= 0) return 'Out of Stock';
  if (Number(material.quantity) <= Number(material.minThreshold)) return 'Low Stock';
  return 'In Stock';
}
