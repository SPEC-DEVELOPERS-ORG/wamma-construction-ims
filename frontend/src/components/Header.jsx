import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { roleLabel } from '../data/constants';
import { formatTimestamp } from '../services/requestService';
import { useApp } from '../hooks/useApp';

const PAGE_TITLES = {
  '/': { title: 'Dashboard Overview', crumb: 'Home' },
  '/requests': { title: 'Material Requests & Approvals', crumb: 'Procurement' },
  '/projects': { title: 'Projects Management', crumb: 'Operations' },
  '/inventory': { title: 'Inventory & Stock Control', crumb: 'Warehouse' },
  '/procurement': { title: 'Procurement & Suppliers', crumb: 'Procurement' },
  '/audit-log': { title: 'System Audit Log', crumb: 'Security' },
  '/settings': { title: 'Profile & Workspace Settings', crumb: 'System' },
  '/company-admin': { title: 'Company & Invitation Administration', crumb: 'System' },
};

export default function Header({ onOpenMobileMenu, onLogout }) {
  const {
    activeCompany,
    activeCompanyId,
    currentUser,
    role,
    auditLogs,
    pendingRequestCount,
    lowStockCount,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const notifRef = useRef(null);
  const userRef = useRef(null);

  const companyCode = activeCompany?.company_code || activeCompanyId || 'Workspace';
  const companyName = activeCompany?.company_name || 'Wamma IMS';
  const userName = currentUser?.fullName || currentUser?.email || 'User';

  const pageMeta = PAGE_TITLES[location.pathname] || {
    title: 'Wamma Construction IMS',
    crumb: 'Workspace',
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const alertTotal = pendingRequestCount + lowStockCount;
  const recentLogs = auditLogs.slice(0, 6);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    if (onLogout) await onLogout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="wcims-header">
      <div className="wcims-topbar-inner">
        <div className="wcims-topbar-left">
          <button
            type="button"
            className="wcims-mobile-menu-btn"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>

          <div>
            <div className="wcims-breadcrumb">
              <span>{companyCode}</span>
              <span>/</span>
              <span>{pageMeta.crumb}</span>
            </div>
            <h1 className="wcims-page-title">{pageMeta.title}</h1>
          </div>
        </div>

        <div className="wcims-header-controls">
          <div className="wcims-tenant-pill" title={`Active company: ${companyName}`}>
            <ShieldCheck size={15} />
            <span>{companyName}</span>
            <code>{companyCode}</code>
          </div>

          <span className="wcims-role-chip wcims-role-approver">
            {roleLabel(role)}
          </span>

          <div className="wcims-dropdown-anchor" ref={notifRef}>
            <button
              type="button"
              className="wcims-topbar-icon-btn"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setUserMenuOpen(false);
              }}
              aria-label="Open notifications"
            >
              <Bell size={18} />
              {alertTotal > 0 && <span className="wcims-bell-badge">{alertTotal}</span>}
            </button>

            {notifOpen && (
              <div className="wcims-dropdown-panel wcims-notif-panel">
                <div className="wcims-dropdown-header">
                  <strong>Live Alerts &amp; Activity</strong>
                  <span>{alertTotal} attention</span>
                </div>
                <div className="wcims-notif-summary">
                  <Link to="/requests" onClick={() => setNotifOpen(false)}>
                    <strong>{pendingRequestCount}</strong> pending requests
                  </Link>
                  <Link to="/inventory" onClick={() => setNotifOpen(false)}>
                    <strong>{lowStockCount}</strong> low/out stock
                  </Link>
                </div>
                <div className="wcims-notif-list">
                  {recentLogs.map((log) => (
                    <div key={log.id} className="wcims-notif-item">
                      <strong>{log.action}</strong>
                      <p>{log.detail}</p>
                      <time>{formatTimestamp(log.timestamp)}</time>
                    </div>
                  ))}
                </div>
                <Link
                  to="/audit-log"
                  className="wcims-dropdown-footer-link"
                  onClick={() => setNotifOpen(false)}
                >
                  View full audit log →
                </Link>
              </div>
            )}
          </div>

          <div className="wcims-dropdown-anchor" ref={userRef}>
            <button
              type="button"
              className="wcims-profile-trigger"
              onClick={() => {
                setUserMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={userMenuOpen}
            >
              <span
                className="wcims-avatar"
                style={{ backgroundColor: '#1d4ed8' }}
              >
                {currentUser?.avatarInitials || 'U'}
              </span>
              <span className="wcims-profile-text">
                <strong>{userName}</strong>
                <span>{roleLabel(role)}</span>
              </span>
              <ChevronDown size={15} />
            </button>

            {userMenuOpen && (
              <div className="wcims-dropdown-panel wcims-user-panel">
                <div className="wcims-user-panel-header">
                  <strong>{userName}</strong>
                  <span>{currentUser?.email}</span>
                  <span className="wcims-role-chip wcims-role-approver">
                    {currentUser?.department || roleLabel(role)}
                  </span>
                </div>
                <Link
                  to="/settings"
                  className="wcims-dropdown-item"
                  onClick={() => setUserMenuOpen(false)}
                >
                  <Settings size={15} />
                  <span>Profile &amp; Settings</span>
                </Link>
                <button
                  type="button"
                  className="wcims-dropdown-item wcims-dropdown-danger"
                  onClick={handleSignOut}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
