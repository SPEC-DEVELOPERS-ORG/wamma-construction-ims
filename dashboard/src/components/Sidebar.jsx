import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Box, ShoppingCart, Briefcase, Users, CalendarDays,
  ChartColumn, Settings, HardHat, ChevronRight, ChevronDown,
} from "lucide-react";
import "./Sidebar.css";
import logo from "../assets/wamma-logo.png";

const navigation = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Inventory", icon: Box, children: [
    { label: "Overview", path: "/inventory" },
    { label: "Stock Management", path: "/inventory/stock" },
  ] },
  { label: "Procurement", icon: ShoppingCart, children: [
    { label: "Procurement", path: "/inventory/procurement" },
    { label: "Material Requests", path: "/material-requests" },
  ] },
  { label: "Projects", path: "/projects", icon: Briefcase },
  { label: "Organization", path: "/organization", icon: Users },
  { label: "Attendance & Finance", icon: CalendarDays, children: [
    { label: "Attendance", path: "/attendance" },
    { label: "Finance", path: "/finance" },
  ] },
  { label: "Reports", path: "/reports", icon: ChartColumn },
  { label: "Settings", path: "/settings", icon: Settings },
];

function Sidebar({ collapsed, onToggle }) {
  const { pathname } = useLocation();
  const [openGroup, setOpenGroup] = useState(
    () => navigation.find((item) =>
      item.children?.some((child) => child.path === pathname))?.label
  );
  const [previousPathname, setPreviousPathname] = useState(pathname);

  let expandedGroup = openGroup;
  if (pathname !== previousPathname) {
    setPreviousPathname(pathname);
    const group = navigation.find((item) =>
      item.children?.some((child) => child.path === pathname))?.label;
    if (group) expandedGroup = group;
  }

  const renderLink = ({ label, path, icon: Icon }) => (
    <NavLink
      key={path}
      to={path}
      end
      title={collapsed ? label : ""}
      className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
    >
      {Icon && <Icon size={20} />}
      {!collapsed && <span>{label}</span>}
    </NavLink>
  );

  return (
    <aside className={`sidebar wm-side ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-brand">
      <img className="wm-logo" src={logo} alt="Wamma Construction logo" />
        {!collapsed && (
          <div>
            <h2>WAMMA</h2>
            <p>Construction</p>
          </div>
        )}
        <button
          className="sidebar-toggle"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "›" : "‹"}
        </button>
      </div>

      <nav className="sidebar-nav">
        {navigation.map((item) => {
          if (!item.children) return renderLink(item);

          if (collapsed) {
            return item.children.map((child) =>
              renderLink({ ...child, icon: item.icon }));
          }

          const Icon = item.icon;
          const open = expandedGroup === item.label;

          return (
            <div key={item.label}>
              <button
                type="button"
                className="nav-link wm-group"
                aria-expanded={open}
                onClick={() => setOpenGroup(open ? null : item.label)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {open && (
                <div className="wm-sub">{item.children.map(renderLink)}</div>
              )}
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="wm-card">
          <HardHat size={48} />
          <p>Building<br />A Better Tomorrow</p>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
