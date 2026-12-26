import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { titleCase } from '../../data/constants';
import { useAdmin } from '../../hooks/useAdmin';
import './DashboardHome.css';

function DashboardHome() {
  const {
    projects,
    users,
    materials,
    requests,
    auditLogs,
    metrics,
    adminUser,
    role,
    activeCompany,
    hasPermission,
    decideRequest,
  } = useAdmin();

  const projectStatuses = [
    { label: 'Active', status: 'active', color: '#2563eb' },
    { label: 'Planned', status: 'planned', color: '#f59e0b' },
    { label: 'Completed', status: 'completed', color: '#16a34a' },
    { label: 'On Hold', status: 'on_hold', color: '#dc2626' },
  ].map((item) => ({
    ...item,
    count: projects.filter((p) => p.status === item.status).length,
  }));

  const maxProjectCount = Math.max(...projectStatuses.map((s) => s.count), 1);

  const healthyCount = materials.filter((m) => m.quantity > m.reorderLevel).length;
  const totalMaterials = materials.length || 1;
  const healthyPct = Math.round((healthyCount / totalMaterials) * 100);
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (healthyPct / 100) * circumference;

  const pendingList = requests.filter((r) => r.rawStatus === 'pending');
  const recentLogs = auditLogs.slice(0, 5);
  const canApprove = ['administrator', 'project_manager', 'department_manager'].includes(role);

  return (
    <div className="wamma-dashboard adm-page">
      <section className="dash-welcome">
        <div className="dash-welcome-content">
          <span className="dash-eyebrow">
            WAMMA CONSTRUCTION · {titleCase(role).toUpperCase()} WORKSPACE
          </span>
          <h2>Welcome back, {adminUser.fullName || adminUser.email || 'User'}</h2>
          <p>
            {activeCompany?.company_name || 'Your company'} · {projects.length} projects,{' '}
            {users.length > 0 ? `${users.length} user accounts, ` : ''}
            {materials.length} inventory SKUs, {metrics.pendingRequests} pending approvals, and
            ETB {metrics.netBalance.toLocaleString()} net balance.
          </p>
        </div>
      </section>

      <section className="adm-kpi-grid">
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon blue"><Briefcase size={20} /></div>
          <div>
            <span>Active Projects</span>
            <strong>{metrics.activeProjects}</strong>
            <small>{projects.length} total registered</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon teal"><Users size={20} /></div>
          <div>
            <span>Active Users</span>
            <strong>{metrics.activeEmployees}</strong>
            <small>{users.length > 0 ? `${users.length} total user accounts` : 'Visible workforce'}</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon amber"><ClipboardCheck size={20} /></div>
          <div>
            <span>Pending Approvals</span>
            <strong>{metrics.pendingRequests}</strong>
            <small>{requests.length} total material requests</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon red"><AlertTriangle size={20} /></div>
          <div>
            <span>Low Stock Alerts</span>
            <strong>{metrics.lowStock}</strong>
            <small>Value: ETB {metrics.inventoryValue.toLocaleString()}</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon green"><Wallet size={20} /></div>
          <div>
            <span>Net Finance Balance</span>
            <strong className="adm-kpi-sm">ETB {metrics.netBalance.toLocaleString()}</strong>
            <small>Income: ETB {metrics.income.toLocaleString()}</small>
          </div>
        </article>
      </section>

      <section className="dash-main-grid">
        <article className="dash-panel">
          <div className="adm-panel-head">
            <div>
              <h3 className="dash-panel-title">Project Overview</h3>
              <p className="dash-panel-subtitle">Distribution across all system statuses</p>
            </div>
            <Link to="/projects" className="adm-link">Manage <ArrowRight size={13} /></Link>
          </div>

          <svg className="dash-chart" viewBox="0 0 440 165" role="img" aria-label="Project status distribution">
            {[0, 1, 2, 3].map((line) => (
              <line key={line} x1="35" y1={15 + line * 40} x2="425" y2={15 + line * 40} stroke="#edf1f5" strokeWidth="1" />
            ))}
            {projectStatuses.map((item, idx) => {
              const height = (item.count / maxProjectCount) * 105;
              const x = 65 + idx * 95;
              return (
                <g key={item.status}>
                  <rect x={x} y={135 - height} width="42" height={height} rx="6" fill={item.color} />
                  <text x={x + 21} y={126 - height} textAnchor="middle" fill="#344b65" fontSize="12" fontWeight="700">
                    {item.count}
                  </text>
                  <text x={x + 21} y="153" textAnchor="middle" fill="#64748b" fontSize="10.5">
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </article>

        <article className="dash-panel">
          <div className="adm-panel-head">
            <div>
              <h3 className="dash-panel-title">Inventory Health</h3>
              <p className="dash-panel-subtitle">SKUs above reorder threshold</p>
            </div>
            <Link to="/inventory" className="adm-link">Open <ArrowRight size={13} /></Link>
          </div>

          <div className="dash-donut-wrap">
            <svg className="dash-donut" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="45" fill="none" stroke="#fee2e2" strokeWidth="12" />
              <circle
                cx="60"
                cy="60"
                r="45"
                fill="none"
                stroke="#16a34a"
                strokeWidth="12"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 60 60)"
              />
              <text x="60" y="57" textAnchor="middle" fill="#0f172a" fontSize="18" fontWeight="800">
                {healthyPct}%
              </text>
              <text x="60" y="72" textAnchor="middle" fill="#64748b" fontSize="9">
                Healthy SKUs
              </text>
            </svg>
            <p className="dash-donut-message">
              <strong>{healthyCount}</strong> healthy · <strong>{metrics.lowStock}</strong> low/out of stock
            </p>
          </div>
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Quick Actions</h3>
          <p className="dash-panel-subtitle">Jump straight into your workspace controls</p>
          <div className="dash-actions">
            {role === 'administrator' && (
              <Link className="dash-action" to="/organization"><Users size={16} /> Manage Users &amp; Roles</Link>
            )}
            {canApprove && (
              <Link className="dash-action" to="/material-requests"><CheckCircle2 size={16} /> Review Approvals ({metrics.pendingRequests})</Link>
            )}
            {hasPermission('inventory:read') && (
              <Link className="dash-action" to="/inventory/stock"><Box size={16} /> Stock Control</Link>
            )}
            {hasPermission('finance:read') && (
              <Link className="dash-action" to="/finance"><TrendingUp size={16} /> Finance &amp; Payments</Link>
            )}
          </div>
        </article>
      </section>

      <section className="dash-bottom-grid">
        <article className="dash-panel">
          <div className="adm-panel-head">
            <div>
              <h3 className="dash-panel-title">Pending Material Approvals</h3>
              <p className="dash-panel-subtitle">Approve or reject directly from the console</p>
            </div>
            <Link to="/material-requests" className="adm-link">All <ArrowRight size={13} /></Link>
          </div>
          {pendingList.length === 0 ? (
            <div className="dash-empty">All material requests have been reviewed.</div>
          ) : (
            <div className="dash-list">
              {pendingList.map((req) => (
                <div className="adm-approval-row" key={req.id}>
                  <div>
                    <strong>{req.id} · {req.project}</strong>
                    <span>{req.requester} · ETB {req.estimatedCost.toLocaleString()}</span>
                  </div>
                  {canApprove && (
                    <div className="adm-row-btns">
                      <button
                        type="button"
                        className="adm-btn adm-btn-success adm-btn-xs"
                        onClick={() => decideRequest(req.id, 'approved', 'Approved from dashboard')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn-danger adm-btn-xs"
                        onClick={() => decideRequest(req.id, 'rejected', 'Rejected from dashboard')}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="dash-panel">
          <div className="adm-panel-head">
            <div>
              <h3 className="dash-panel-title">Recent Projects</h3>
              <p className="dash-panel-subtitle">Progress across active construction sites</p>
            </div>
            <Link to="/projects" className="adm-link">All <ArrowRight size={13} /></Link>
          </div>
          <div className="dash-list">
            {projects.slice(0, 4).map((p) => (
              <div className="dash-list-item" key={p.id}>
                <span className="dash-list-marker" />
                <div className="dash-list-content">
                  <strong>{p.name}</strong>
                  <span>{p.project_code} · {p.site_location}</span>
                </div>
                <span className="dash-status">{titleCase(p.status)}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="dash-panel">
          <div className="adm-panel-head">
            <div>
              <h3 className="dash-panel-title">Live System Audit Log</h3>
              <p className="dash-panel-subtitle">Latest administrator &amp; staff actions</p>
            </div>
            <Link to="/settings" className="adm-link">Full Log <ArrowRight size={13} /></Link>
          </div>
          <div className="dash-list">
            {recentLogs.map((log) => (
              <div className="dash-list-item" key={log.id}>
                <span className="dash-list-marker" />
                <div className="dash-list-content">
                  <strong>{log.action} · {log.target}</strong>
                  <span>{log.actor} — {log.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

export default DashboardHome;
