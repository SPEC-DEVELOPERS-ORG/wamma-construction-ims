
import { NavLink } from "react-router-dom";

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h2>WAMMA</h2>
        <p>Construction Management</p>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">WORKSPACE</p>

        <nav className="sidebar-nav">
          <NavLink
            to="/inventory"
            end
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            <span className="nav-icon">▦</span>
            Inventory Overview
          </NavLink>

          <NavLink
            to="/inventory/stock"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            <span className="nav-icon">▤</span>
            Stock Management
          </NavLink>

          <NavLink
            to="/inventory/procurement"
            className={({ isActive }) =>
              isActive ? "nav-link active" : "nav-link"
            }
          >
            <span className="nav-icon">▧</span>
            Procurement
          </NavLink>
        </nav>
      </div>

      <div className="sidebar-footer">
        <p>Wamma Construction IMS</p>
        <span>Inventory & Procurement</span>
      </div>
    </aside>
  );
}

export default Sidebar;
