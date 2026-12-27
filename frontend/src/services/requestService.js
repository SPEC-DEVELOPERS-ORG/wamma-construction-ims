import { MATERIAL_REQUEST_STATUSES, titleCase } from '../data/constants';

export const REQUEST_STATUSES = ['all', ...MATERIAL_REQUEST_STATUSES];

export function getRequestEstimatedValue(request) {
  if (!request) return 0;
  if (Number.isFinite(Number(request.estimatedCost)) && Number(request.estimatedCost) > 0) {
    return Number(request.estimatedCost);
  }
  if (!Array.isArray(request.items)) return 0;
  return request.items.reduce(
    (sum, item) =>
      sum +
      (Number(item.quantity_requested) || 0) *
        (Number(item.unit_cost ?? item.unitCost) || 0),
    0
  );
}

export function getRequestCounts(requests) {
  return {
    all: requests.length,
    pending: requests.filter((r) => r.rawStatus === 'pending').length,
    approved: requests.filter((r) => r.rawStatus === 'approved').length,
    rejected: requests.filter((r) => r.rawStatus === 'rejected').length,
  };
}

export function filterRequests(requests, { status = 'all', search = '' } = {}) {
  const q = search.trim().toLowerCase();
  return requests
    .filter((req) => status === 'all' || req.rawStatus === status)
    .filter((req) => {
      if (!q) return true;
      return (
        String(req.id).toLowerCase().includes(q) ||
        String(req.project || '').toLowerCase().includes(q) ||
        String(req.requester || '').toLowerCase().includes(q) ||
        String(req.description || '').toLowerCase().includes(q) ||
        String(req.itemsSummary || '').toLowerCase().includes(q) ||
        (Array.isArray(req.items) &&
          req.items.some((item) =>
            String(item.material_name || item.sku || '').toLowerCase().includes(q)
          ))
      );
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export function exportRequestsToCSV(requests) {
  const escapeCsv = (val) => {
    let str = String(val ?? '');
    // Neutralize spreadsheet formula injection and quote embedded CR/newlines safely.
    if (/^[=+\-@]/.test(str)) str = `'${str}`;
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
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
    titleCase(r.rawStatus),
    r.priority,
    r.project,
    r.requester,
    titleCase(r.role),
    r.needed_by || '',
    r.itemsSummary,
    getRequestEstimatedValue(r),
    r.createdAt,
    r.decidedBy,
    r.comment,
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
  const str = String(isoString);
  // Date-only values are parsed as UTC by Date(); render them as local calendar dates.
  const dateOnly = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(str);
  if (Number.isNaN(date.getTime())) return str;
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
  const quantity = Number(material.quantity) || 0;
  const threshold = Number(material.reorderLevel) || 0;
  if (quantity <= 0) return 'Out of Stock';
  if (quantity <= threshold) return 'Low Stock';
  return 'In Stock';
}
