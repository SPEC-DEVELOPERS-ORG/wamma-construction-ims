
import { NavLink } from "react-router-dom";

const navigation = [
  {
    section: "OVERVIEW",
    items: [
      { label: "Dashboard", path: "/", icon: "▦", end: true },
    ],
  },
  {
    section: "OPERATIONS",
    items: [
      { label: "Inventory", path: "/inventory", icon: "▤" },
      { label: "Stock Management", path: "/inventory/stock", icon: "▣" },
      { label: "Procurement", path: "/inventory/procurement", icon: "▧" },
      { label: "Projects", path: "/projects", icon: "◫" },
      { label: "Organization", path: "/organization", icon: "♙" },
      { label: "Attendance", path: "/attendance", icon: "◷" },
      { label: "Finance", path: "/finance", icon: "◈" },
    ],
  },
  {
    section: "MANAGEMENT",
    items: [
      { label: "Material Requests & Approvals", path: "/material-requests", icon: "☑" },
      { label: "Reports", path: "/reports", icon: "▥" },
      { label: "Settings", path: "/settings", icon: "⚙" },
    ],
  },
];

function Sidebar({ collapsed, onToggle }) {
  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-brand">
        <div className="brand-mark">W</div>

        {!collapsed && (
          <div>
            <h2>WAMMA</h2>
            <p>CONSTRUCTION IMS</p>
          </div>
        )}

        <button
          className="sidebar-toggle"
          onClick={onToggle}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "›" : "‹"}
        </button>
      </div>

      <nav className="sidebar-nav">
        {navigation.map((group) => (
          <div className="sidebar-section" key={group.section}>
            {!collapsed && (
              <p className="sidebar-label">{group.section}</p>
            )}

            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                title={collapsed ? item.label : ""}
                className={({ isActive }) =>
                  isActive ? "nav-link active" : "nav-link"
                }
              >
                <span className="nav-icon">{item.icon}</span>
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="sidebar-footer">
          <p>Wamma Construction</p>
          <span>Management Workspace</span>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
