import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Building2, LogOut, ShieldCheck } from 'lucide-react';
import { ROLE_LABELS, titleCase } from '../data/constants';
import { useAdmin } from '../hooks/useAdmin';

const PAGE_TITLES = {
  '/': 'System Overview',
  '/inventory': 'Inventory Overview',
  '/inventory/stock': 'Stock Management',
  '/inventory/procurement': 'Procurement & Suppliers',
  '/projects': 'Projects Control',
  '/organization': 'Organization & Users (RBAC)',
  '/attendance': 'Attendance Tracking',
  '/finance': 'Finance & Budgeting',
  '/material-requests': 'Material Requests & Approvals',
  '/reports': 'Reports & Exports',
  '/settings': 'Settings & Audit Log',
};

function Header({ onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { adminUser, role, activeCompany, memberships, metrics, hasPermission } = useAdmin();

  const currentPage = PAGE_TITLES[location.pathname] || 'Dashboard';
  const alertCount = (hasPermission('requests:read') ? metrics.pendingRequests : 0) +
    (hasPermission('inventory:read') ? metrics.lowStock : 0);
  const initials = String(adminUser.fullName || adminUser.email || 'U')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <header className="dashboard-header adm-topbar">
      <div className="header-title">
        <p className="header-breadcrumb">
          Wamma / {activeCompany?.company_name || 'Workspace'} / {currentPage}
        </p>
        <h1>{currentPage}</h1>
      </div>

      <div className="adm-topbar-right">
        <span className="adm-mode-pill is-live" title="Connected to live API">
          <ShieldCheck size={14} />
          {activeCompany?.company_name || 'Live Workspace'}
        </span>

        {memberships.length > 1 && (
          <button
            type="button"
            className="adm-bell-btn"
            onClick={() => navigate('/select-company')}
            title="Switch company"
          >
            <Building2 size={17} />
          </button>
        )}

        {hasPermission('requests:read') && (
          <button
            type="button"
            className="adm-bell-btn"
            onClick={() => navigate('/material-requests')}
            title={`${metrics.pendingRequests} pending approvals, ${metrics.lowStock} low stock`}
          >
            <Bell size={17} />
            {alertCount > 0 && <span className="adm-bell-count">{alertCount}</span>}
          </button>
        )}

        <div className="adm-admin-chip">
          <span className="adm-admin-avatar">{initials || 'U'}</span>
          <div>
            <strong>{adminUser.fullName || adminUser.email || 'User'}</strong>
            <span>{ROLE_LABELS[role] || titleCase(role)}</span>
          </div>
        </div>

        <button type="button" className="logout-button adm-logout-btn" onClick={onLogout}>
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

export default Header;
