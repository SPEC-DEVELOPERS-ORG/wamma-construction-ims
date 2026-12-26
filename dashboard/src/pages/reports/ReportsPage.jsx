import { Download } from 'lucide-react';
import { ROLE_LABELS, titleCase } from '../../data/constants';
import { useAdmin } from '../../hooks/useAdmin';

function downloadCSV(filename, headers, rows) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ReportsPage() {
  const { projects, users, materials, requests, finance, metrics } = useAdmin();

  const reports = [
    {
      title: 'Projects Portfolio Report',
      desc: `${projects.length} projects · Total budget ETB ${projects.reduce((s, p) => s + Number(p.budget_estimate || 0), 0).toLocaleString()}`,
      onExport: () =>
        downloadCSV(
          'wamma-projects-report.csv',
          ['Code', 'Name', 'Client', 'Location', 'Manager', 'Budget (ETB)', 'Milestone Progress %', 'Status'],
          projects.map((p) => [p.project_code, p.name, p.client_name, p.site_location, p.manager_name, p.budget_estimate, p.progress ?? '', titleCase(p.status)])
        ),
    },
    {
      title: 'Workforce & RBAC Report',
      desc: `${users.length} accounts · ${metrics.activeEmployees} active users`,
      onExport: () =>
        downloadCSV(
          'wamma-users-report.csv',
          ['Name', 'Email', 'Department', 'Position', 'Role', 'Status'],
          users.map((e) => [e.fullName, e.email, e.department, e.position, ROLE_LABELS[e.role] || e.role, e.status])
        ),
    },
    {
      title: 'Inventory Valuation Report',
      desc: `${materials.length} SKUs · Value ETB ${metrics.inventoryValue.toLocaleString()}`,
      onExport: () =>
        downloadCSV(
          'wamma-inventory-report.csv',
          ['SKU', 'Name', 'Category', 'Qty', 'Unit', 'Reorder', 'Unit Cost', 'Supplier'],
          materials.map((m) => [m.sku, m.name, m.category, m.quantity, m.unit, m.reorderLevel, m.unitCost, m.supplier])
        ),
    },
    {
      title: 'Material Requests Report',
      desc: `${requests.length} requests · ${metrics.pendingRequests} pending`,
      onExport: () =>
        downloadCSV(
          'wamma-requests-report.csv',
          ['ID', 'Project', 'Requester', 'Priority', 'Est Cost (ETB)', 'Status', 'Decided By'],
          requests.map((r) => [r.id, r.project, r.requester, r.priority, r.estimatedCost, titleCase(r.rawStatus), r.decidedBy || ''])
        ),
    },
    {
      title: 'Financial Ledger Report',
      desc: `${finance.length} transactions · Net ETB ${metrics.netBalance.toLocaleString()}`,
      onExport: () =>
        downloadCSV(
          'wamma-finance-report.csv',
          ['Ref', 'Type', 'Category', 'Project', 'Description', 'Date', 'Amount (ETB)', 'Status'],
          finance.map((f) => [f.id, f.type, f.category, f.project, f.description, f.date, f.amount, titleCase(f.rawStatus)])
        ),
    },
  ];

  return (
    <div className="adm-page">
      <div className="adm-reports-grid">
        {reports.map((rep) => (
          <article className="adm-card adm-report-card" key={rep.title}>
            <div>
              <h3>{rep.title}</h3>
              <p className="adm-muted">{rep.desc}</p>
            </div>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={rep.onExport}>
              <Download size={15} /> Export CSV
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

export default ReportsPage;
