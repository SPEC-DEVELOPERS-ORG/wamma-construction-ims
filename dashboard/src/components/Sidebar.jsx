import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Box,
  ShoppingCart,
  Briefcase,
  Users,
  CalendarDays,
  ChartColumn,
  Settings,
  HardHat,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import './Sidebar.css';
import logo from '../assets/wamma-logo.png';
import { ROLE_LABELS, titleCase } from '../data/constants';
import { useAdmin } from '../hooks/useAdmin';

function Sidebar({ collapsed, onToggle }) {
  const { pathname } = useLocation();
  const { metrics, role, activeCompany, hasPermission } = useAdmin();

  const navigation = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    {
      label: 'Inventory',
      icon: Box,
      permission: 'inventory:read',
      badge: metrics.lowStock || null,
      children: [
        { label: 'Overview', path: '/inventory', permission: 'inventory:read' },
        { label: 'Stock Management', path: '/inventory/stock', permission: 'inventory:read' },
      ],
    },
    {
      label: 'Procurement',
      icon: ShoppingCart,
      badge: metrics.pendingRequests || null,
      children: [
        { label: 'Procurement & POs', path: '/inventory/procurement', permission: 'inventory:read' },
        { label: 'Material Requests', path: '/material-requests', permission: 'requests:read' },
      ],
    },
    { label: 'Projects', path: '/projects', icon: Briefcase, permission: 'projects:read' },
    { label: 'Organization', path: '/organization', icon: Users, adminOnly: true },
    {
      label: 'Attendance & Finance',
      icon: CalendarDays,
      children: [
        { label: 'Attendance', path: '/attendance', permission: 'attendance:read' },
        { label: 'Finance', path: '/finance', permission: 'finance:read' },
      ],
    },
    { label: 'Reports', path: '/reports', icon: ChartColumn, permission: 'reports:read' },
    { label: 'Settings & Logs', path: '/settings', icon: Settings },
  ]
    .map((item) => {
      if (item.adminOnly && role !== 'administrator') return null;
      if (item.permission && !hasPermission(item.permission)) return null;
      if (item.children) {
        const children = item.children.filter(
          (child) => !child.permission || hasPermission(child.permission)
        );
        if (children.length === 0) return null;
        return { ...item, children };
      }
      return item;
    })
    .filter(Boolean);

  const [openGroup, setOpenGroup] = useState(
    () =>
      navigation.find((item) =>
        item.children?.some((child) => child.path === pathname)
      )?.label || 'Procurement'
  );

  const renderLink = ({ label, path, icon: Icon }) => (
    <NavLink
      key={path}
      to={path}
      end={path === '/'}
      title={collapsed ? label : ''}
      className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
    >
      {Icon && <Icon size={19} />}
      {!collapsed && <span>{label}</span>}
    </NavLink>
  );

  return (
    <aside className={`sidebar wm-side ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <img className="wm-logo" src={logo} alt="Wamma Construction logo" />
        {!collapsed && (
          <div>
            <h2>WAMMA</h2>
            <p>Admin Console</p>
          </div>
        )}
        <button
          className="sidebar-toggle"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '›' : '‹'}
        </button>
      </div>

      <nav className="sidebar-nav">
        {navigation.map((item) => {
          if (!item.children) return renderLink(item);
          if (collapsed) {
            return item.children.map((child) =>
              renderLink({ ...child, icon: item.icon })
            );
          }

          const Icon = item.icon;
          const open = openGroup === item.label;

          return (
            <div key={item.label}>
              <button
                type="button"
                className="nav-link wm-group"
                aria-expanded={open}
                onClick={() => setOpenGroup(open ? null : item.label)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {item.badge && <span className="adm-side-badge">{item.badge}</span>}
                {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>
              {open && <div className="wm-sub">{item.children.map(renderLink)}</div>}
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="wm-card">
          <HardHat size={40} />
          <p>
            {ROLE_LABELS[role] || titleCase(role)}
            <br />
            {activeCompany?.company_code || 'Company Workspace'}
          </p>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
