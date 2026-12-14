
import { useLocation } from "react-router-dom";

function Header() {
  const location = useLocation();

  const pageTitles = {
    "/inventory": "Inventory Overview",
    "/inventory/stock": "Stock Management",
    "/inventory/procurement": "Procurement",
  };

  const currentPage =
    pageTitles[location.pathname] || "Inventory & Procurement";

  return (
    <header className="dashboard-header">
      <div className="header-title">
        <p className="header-breadcrumb">
          Wamma Construction / Inventory
        </p>
        <h1>{currentPage}</h1>
      </div>

      <div className="header-user">
        <div className="user-info">
          <strong>Inventory Manager</strong>
          <span>Administrator</span>
        </div>

        <div className="user-avatar">IM</div>
      </div>
    </header>
  );
}

export default Header;
