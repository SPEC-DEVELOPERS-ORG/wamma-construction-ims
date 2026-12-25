import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../hooks/useApp';
import { formatTimestamp } from '../services/requestService';

const PAGE_TITLES = {
  '/': { title: 'Dashboard Overview', crumb: 'Home' },
  '/requests': { title: 'Material Requests & Approvals', crumb: 'Procurement' },
  '/projects': { title: 'Projects Management', crumb: 'Operations' },
  '/inventory': { title: 'Inventory & Stock Control', crumb: 'Warehouse' },
  '/procurement': { title: 'Procurement & Suppliers', crumb: 'Procurement' },
  '/audit-log': { title: 'System Audit Log', crumb: 'Security' },
  '/settings': { title: 'Profile & Workspace Settings', crumb: 'System' },
};

/**
 * Top application bar showing page context, tenant isolation badge, live notifications,
 * quick role switcher for testing RBAC/self-approval, and user profile menu.
 */
export default function Header({ onOpenMobileMenu }) {
  const {
    company,
    users,
    currentUser,
    switchUser,
    logout,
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

  const handleSignOut = () => {
    setUserMenuOpen(false);
    logout();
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
              <span>{company.code}</span>
              <span>/</span>
              <span>{pageMeta.crumb}</span>
            </div>
            <h1 className="wcims-page-title">{pageMeta.title}</h1>
          </div>
        </div>

        <div className="wcims-header-controls">
          <div className="wcims-tenant-pill" title={`Active tenant isolation: ${company.id}`}>
            <ShieldCheck size={15} />
            <span>{company.name}</span>
            <code>{company.id}</code>
          </div>

          <div className="wcims-user-switcher">
            <label htmlFor="active-user-select" className="wcims-switcher-label">
              <UserCheck size={14} />
              <span>Role Preview</span>
            </label>
            <select
              id="active-user-select"
              className="wcims-select"
              value={currentUser.id}
              onChange={(e) => switchUser(e.target.value)}
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} — {user.role}
                </option>
              ))}
            </select>
            <span
              className={`wcims-role-chip ${
                currentUser.canApprove ? 'wcims-role-approver' : 'wcims-role-requester'
              }`}
            >
              {currentUser.canApprove ? 'Can Approve' : 'No Approval'}
            </span>
          </div>

          {/* Notifications Dropdown */}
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

          {/* User Profile Dropdown */}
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
                style={{ backgroundColor: currentUser.accentColor }}
              >
                {currentUser.avatarInitials}
              </span>
              <span className="wcims-profile-text">
                <strong>{currentUser.name}</strong>
                <span>{currentUser.role}</span>
              </span>
              <ChevronDown size={15} />
            </button>

            {userMenuOpen && (
              <div className="wcims-dropdown-panel wcims-user-panel">
                <div className="wcims-user-panel-header">
                  <strong>{currentUser.name}</strong>
                  <span>{currentUser.email}</span>
                  <span className="wcims-role-chip wcims-role-approver">
                    {currentUser.department}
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
