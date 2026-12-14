import { INITIAL_REQUESTS, MOCK_PROJECTS } from '../data/mockRequests';

export const REQUEST_STATUSES = ['All', 'Pending', 'Approved', 'Rejected'];

/**
 * Returns projects belonging strictly to the active tenant's company_id.
 * Designed so it can later swap to `api.get('/projects', { params: { company_id } })`.
 */
export function getProjectsByCompany(companyId) {
  if (!companyId) return [];
  return MOCK_PROJECTS.filter((project) => project.company_id === companyId);
}

/**
 * Returns initial mock requests seeded for local state.
 * In production, replace with an API call to GET /api/requests?company_id=...
 */
export function getInitialRequests() {
  return INITIAL_REQUESTS.map((req) => ({
    ...req,
    items: req.items.map((item) => ({ ...item })),
  }));
}

/**
 * Filters requests by tenant company_id and optional status tab, newest first.
 */
export function filterRequestsByCompany(requests, companyId, statusFilter = 'All') {
  if (!companyId) return [];

  return requests
    .filter((req) => req.company_id === companyId)
    .filter((req) => statusFilter === 'All' || req.status === statusFilter)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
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
 * Generates a sequential material request ID (e.g., MR-2026-005).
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
  currentUser,
  projectId,
  description,
  items,
}) {
  if (!currentUser?.company_id) {
    throw new Error('Active user company context is required.');
  }

  const companyProjects = getProjectsByCompany(currentUser.company_id);
  const selectedProject = companyProjects.find((p) => p.id === projectId);
  if (!selectedProject) {
    throw new Error('Selected project does not belong to your company.');
  }

  const trimmedDescription = description.trim();
  if (!trimmedDescription) {
    throw new Error('Please provide a purpose or notes for this request.');
  }

  const cleanedItems = items
    .map((item, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      materialName: item.materialName.trim(),
      quantity: Number(item.quantity),
      unit: item.unit.trim(),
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
