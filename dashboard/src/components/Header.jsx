
import { useLocation } from "react-router-dom";

function Header({ onLogout }) {
  const location = useLocation();

  const pageTitles = {
    "/": "Dashboard",
    "/inventory": "Inventory Overview",
    "/inventory/stock": "Stock Management",
    "/inventory/procurement": "Procurement",
    "/projects": "Projects",
    "/organization": "Organization",
    "/attendance": "Attendance",
    "/finance": "Finance",
    "/material-requests": "Material Requests & Approvals",
    "/reports": "Reports",
    "/settings": "Settings",
  };

  const currentPage =
    pageTitles[location.pathname] || "Dashboard";

  return (
    <header className="dashboard-header">
      <div className="header-title">
        <p className="header-breadcrumb">
          Wamma Construction / {currentPage}
        </p>
        <h1>{currentPage}</h1>
      </div>

      <button
        type="button"
        className="logout-button"
        onClick={onLogout}
      >
        <span>↪</span> Logout
      </button>
    </header>
  );
}

export default Header;
