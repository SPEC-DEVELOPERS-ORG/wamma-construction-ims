import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  Package,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import sitePic from '../assets/sitepic.jpg';
import { roleLabel, titleCase } from '../data/constants';
import {
  formatCurrency,
  formatTimestamp,
  getRequestCounts,
  getRequestEstimatedValue,
  getStockStatus,
} from '../services/requestService';
import { useApp } from '../hooks/useApp';

export default function DashboardPage() {
  const {
    currentUser,
    role,
    activeCompany,
    activeCompanyId,
    projects,
    requests,
    materials,
    purchaseOrders,
    auditLogs,
    pendingRequestCount,
    lowStockCount,
    totalPendingValue,
  } = useApp();

  const companyName = activeCompany?.company_name || 'Wamma IMS';
  const companyCode = activeCompany?.company_code || activeCompanyId || 'Workspace';

  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const counts = getRequestCounts(requests);
  const totalBudget = projects.reduce((sum, p) => sum + (Number(p.budget_estimate) || 0), 0);
  const trackedProgress = projects.filter((p) => p.progress !== null);
  const avgProgress = trackedProgress.length
    ? Math.round(
        trackedProgress.reduce((sum, p) => sum + p.progress, 0) / trackedProgress.length
      )
    : 0;

  const recentRequests = requests.slice(0, 5);
  const lowStockItems = materials
    .filter((m) => getStockStatus(m) !== 'In Stock')
    .slice(0, 5);

  const recentLogs = auditLogs.slice(0, 6);

  const totalRequests = requests.length || 1;
  const statusBars = [
    { label: 'Pending', count: counts.pending, color: '#f59e0b', pct: Math.round((counts.pending / totalRequests) * 100) },
    { label: 'Approved', count: counts.approved, color: '#16a34a', pct: Math.round((counts.approved / totalRequests) * 100) },
    { label: 'Rejected', count: counts.rejected, color: '#dc2626', pct: Math.round((counts.rejected / totalRequests) * 100) },
  ];

  const poTotal = purchaseOrders.reduce((sum, po) => sum + (Number(po.amount) || 0), 0);

  return (
    <div className="wcims-stack-lg">
      <section
        className="wcims-hero-banner"
        style={{
          backgroundImage: `linear-gradient(95deg, rgba(7, 29, 59, 0.94) 0%, rgba(18, 53, 112, 0.78) 55%, rgba(29, 78, 216, 0.45) 100%), url(${sitePic})`,
        }}
      >
        <div className="wcims-hero-content">
          <span className="wcims-hero-eyebrow">
            {companyName} · {companyCode}
          </span>
          <h2>Good day, {(currentUser?.fullName || 'there').split(' ')[0]}</h2>
          <p>
            Signed in as <strong>{roleLabel(role)}</strong>. You have{' '}
            <strong>{pendingRequestCount} pending material request{pendingRequestCount === 1 ? '' : 's'}</strong>{' '}
            worth <strong>{formatCurrency(totalPendingValue)}</strong> and{' '}
            <strong>{lowStockCount} inventory alert{lowStockCount === 1 ? '' : 's'}</strong>{' '}
            requiring attention.
          </p>
          <div className="wcims-hero-actions">
            <Link to="/requests" className="wcims-btn wcims-btn-light">
              <ClipboardList size={16} />
              <span>Open Material Requests</span>
            </Link>
            <Link to="/projects" className="wcims-btn wcims-btn-glass">
              <Briefcase size={16} />
              <span>View Projects</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="wcims-kpi-grid" aria-label="Key metrics">
        <div className="wcims-kpi-card">
          <div className="wcims-kpi-icon wcims-kpi-blue">
            <Briefcase size={20} />
          </div>
          <div>
            <span>Active Projects</span>
            <strong>{activeProjects}</strong>
            <small>{projects.length} total projects</small>
          </div>
        </div>

        <div className="wcims-kpi-card">
          <div className="wcims-kpi-icon wcims-kpi-amber">
            <Clock size={20} />
          </div>
          <div>
            <span>Pending Requests</span>
            <strong>{pendingRequestCount}</strong>
            <small>Est. {formatCurrency(totalPendingValue)}</small>
          </div>
        </div>

        <div className="wcims-kpi-card">
          <div className="wcims-kpi-icon wcims-kpi-green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Approved Requests</span>
            <strong>{counts.approved}</strong>
            <small>PO volume: {formatCurrency(poTotal)}</small>
          </div>
        </div>

        <div className="wcims-kpi-card">
          <div className="wcims-kpi-icon wcims-kpi-red">
            <AlertTriangle size={20} />
          </div>
          <div>
            <span>Low / Out of Stock</span>
            <strong>{lowStockCount}</strong>
            <small>{materials.length} tracked materials</small>
          </div>
        </div>
      </section>

      <div className="wcims-two-col">
        <section className="wcims-card">
          <div className="wcims-section-head">
            <div>
              <h3>Request Status Distribution</h3>
              <p>Live breakdown across {requests.length} company requests</p>
            </div>
            <Link to="/requests" className="wcims-inline-link">
              Manage <ArrowRight size={14} />
            </Link>
          </div>

          <div className="wcims-bar-list">
            {statusBars.map((bar) => (
              <div key={bar.label} className="wcims-bar-item">
                <div className="wcims-bar-meta">
                  <span>{bar.label}</span>
                  <strong>
                    {bar.count} ({bar.pct}%)
                  </strong>
                </div>
                <div className="wcims-progress-track">
                  <div
                    className="wcims-progress-fill"
                    style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="wcims-budget-summary">
            <div className="wcims-budget-head">
              <span>
                <TrendingUp size={15} /> Average Milestone Completion
              </span>
              <strong>{avgProgress}%</strong>
            </div>
            <div className="wcims-progress-track wcims-progress-lg">
              <div
                className="wcims-progress-fill"
                style={{ width: `${Math.min(avgProgress, 100)}%`, backgroundColor: '#1d4ed8' }}
              />
            </div>
            <div className="wcims-budget-foot">
              <span>Projects with milestones: {trackedProgress.length}</span>
              <span>Total Budget: {formatCurrency(totalBudget)}</span>
            </div>
          </div>
        </section>

        <section className="wcims-card">
          <div className="wcims-section-head">
            <div>
              <h3>Project Progress Snapshot</h3>
              <p>Completion status from recorded milestones</p>
            </div>
            <Link to="/projects" className="wcims-inline-link">
              All Projects <ArrowRight size={14} />
            </Link>
          </div>

          <div className="wcims-bar-list">
            {projects.slice(0, 5).map((project) => {
              const pct = project.progress ?? 0;
              return (
                <div key={project.id} className="wcims-bar-item">
                  <div className="wcims-bar-meta">
                    <span>
                      <strong>{project.name}</strong> · <small>{project.site_location}</small>
                    </span>
                    <strong>{project.progress === null ? '—' : `${pct}%`}</strong>
                  </div>
                  <div className="wcims-progress-track">
                    <div
                      className="wcims-progress-fill"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          project.status === 'completed'
                            ? '#16a34a'
                            : project.status === 'on_hold'
                              ? '#f59e0b'
                              : '#2563eb',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="wcims-two-col wcims-two-col-wide">
        <section className="wcims-card">
          <div className="wcims-section-head">
            <div>
              <h3>Recent Material Requests</h3>
              <p>Newest submissions across {companyName}</p>
            </div>
            <Link to="/requests" className="wcims-inline-link">
              View Queue <ArrowRight size={14} />
            </Link>
          </div>

          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Project</th>
                  <th>Requester</th>
                  <th className="wcims-col-num">Est. Value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <code className="wcims-code-id">{req.id}</code>
                    </td>
                    <td>{req.project}</td>
                    <td>{req.requester}</td>
                    <td className="wcims-col-num">
                      {formatCurrency(getRequestEstimatedValue(req))}
                    </td>
                    <td>
                      <span className={`wcims-badge wcims-badge-${req.rawStatus}`}>
                        {titleCase(req.rawStatus)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wcims-card">
          <div className="wcims-section-head">
            <div>
              <h3>Low Stock Alerts</h3>
              <p>Materials at or below reorder threshold</p>
            </div>
            <Link to="/inventory" className="wcims-inline-link">
              Restock <ArrowRight size={14} />
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="wcims-empty-mini">All stock levels are healthy.</div>
          ) : (
            <div className="wcims-alert-list">
              {lowStockItems.map((item) => {
                const status = getStockStatus(item);
                return (
                  <div key={item.id} className="wcims-alert-row">
                    <div className="wcims-alert-row-icon">
                      <Package size={16} />
                    </div>
                    <div className="wcims-alert-row-body">
                      <strong>{item.name}</strong>
                      <span>
                        {item.quantity} / {item.reorderLevel} {item.unit} · {item.supplier}
                      </span>
                    </div>
                    <span
                      className={`wcims-badge ${
                        status === 'Out of Stock'
                          ? 'wcims-badge-rejected'
                          : 'wcims-badge-pending'
                      }`}
                    >
                      {status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="wcims-card">
        <div className="wcims-section-head">
          <div>
            <h3>Recent Activity Feed</h3>
            <p>Backend request decisions and workspace activity</p>
          </div>
          <Link to="/audit-log" className="wcims-inline-link">
            Full Log <ArrowRight size={14} />
          </Link>
        </div>

        <div className="wcims-activity-grid">
          {recentLogs.map((log) => (
            <div key={log.id} className="wcims-activity-tile">
              <div className="wcims-activity-tile-top">
                <span className="wcims-category-pill">{log.module}</span>
                <time>{formatTimestamp(log.timestamp)}</time>
              </div>
              <strong>{log.action}</strong>
              <p>{log.detail}</p>
              <small>{log.actor}</small>
            </div>
          ))}
        </div>

        <div className="wcims-quick-links-bar">
          <Link to="/requests" className="wcims-quick-chip">
            <ClipboardList size={14} /> Submit Request
          </Link>
          <Link to="/inventory" className="wcims-quick-chip">
            <Package size={14} /> Record Stock In/Out
          </Link>
          <Link to="/procurement" className="wcims-quick-chip">
            <ShoppingCart size={14} /> Create Purchase Order
          </Link>
        </div>
      </section>
    </div>
  );
}
