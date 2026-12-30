import { NavLink } from 'react-router-dom';
import {
  Activity,
  Building2,
  Box,
  Briefcase,
  CalendarDays,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CircleUser,
  ClipboardList,
  HardHat,
  LayoutDashboard,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import wammaLogo from '../assets/wamma-logo.png';
import { useApp } from '../hooks/useApp';

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { pendingRequestCount, lowStockCount, activeCompany, activeCompanyId, isSystemAdmin } = useApp();
  const companyCode = activeCompany?.company_code || activeCompanyId || 'Workspace';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: '/requests',
      label: 'Material Requests',
      icon: ClipboardList,
      badge: pendingRequestCount > 0 ? pendingRequestCount : null,
      badgeTone: 'warning',
    },
    { to: '/projects', label: 'Projects', icon: Briefcase, end: true },
    {
      to: '/inventory',
      label: 'Inventory & Stock',
      icon: Box,
      badge: lowStockCount > 0 ? lowStockCount : null,
      badgeTone: 'danger',
    },
    { to: '/procurement', label: 'Procurement', icon: ShoppingCart, end: true },
    { to: '/audit-log', label: 'Audit Log', icon: Activity, end: true },
    { to: '/attendance', label: 'Attendance', icon: CalendarDays, end: true },
    { to: '/organization', label: 'Organization', icon: Users, end: true },
    { to: '/finance', label: 'Finance', icon: Wallet, end: true },
    { to: '/reports', label: 'Reports', icon: ChartColumn, end: true },
    { to: '/profile', label: 'My Profile', icon: CircleUser, end: true },
    { to: '/settings', label: 'Settings', icon: Settings, end: true },
    ...(isSystemAdmin
      ? [{ to: '/company-admin', label: 'Company Admin', icon: Building2, end: true }]
      : []),
  ];

  return (
    <aside
      className={`wcims-sidebar ${collapsed ? 'is-collapsed' : ''} ${
        mobileOpen ? 'is-mobile-open' : ''
      }`}
      aria-label="Main navigation"
    >
      <div className="wcims-sidebar-brand">
        <div className="wcims-sidebar-logo">
          <img src={wammaLogo} alt="Wamma logo" />
        </div>
        {!collapsed && (
          <div className="wcims-sidebar-brand-text">
            <strong>WAMMA</strong>
            <span>{companyCode} Workspace</span>
          </div>
        )}
        <button
          type="button"
          className="wcims-sidebar-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
        <button
          type="button"
          className="wcims-sidebar-mobile-close"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="wcims-sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed ? item.label : undefined}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `wcims-nav-link ${isActive ? 'is-active' : ''}`
              }
            >
              <Icon size={19} className="wcims-nav-icon" />
              {!collapsed && <span className="wcims-nav-label">{item.label}</span>}
              {!collapsed && item.badge != null && (
                <span className={`wcims-nav-badge wcims-nav-badge-${item.badgeTone}`}>
                  {item.badge}
                </span>
              )}
              {collapsed && item.badge != null && (
                <span
                  className={`wcims-nav-dot wcims-nav-dot-${item.badgeTone}`}
                  aria-hidden="true"
                />
              )}
            </NavLink>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="wcims-sidebar-footer-card">
          <HardHat size={26} />
          <div>
            <strong>Building Better</strong>
            <span>Live Workspace · {companyCode}</span>
          </div>
        </div>
      )}
    </aside>
  );
}

