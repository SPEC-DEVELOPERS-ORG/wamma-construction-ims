import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import ToastContainer from './ToastContainer';

function DashboardLayout({ onLogout }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className={`dashboard-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />

      <div className="dashboard-main">
        <Header onLogout={onLogout} />
        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}

export default DashboardLayout;
