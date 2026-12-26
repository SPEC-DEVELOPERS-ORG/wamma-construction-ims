import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import ToastContainer from '../components/ToastContainer';
import { useApp } from '../hooks/useApp';

export default function AppLayout({ onLogout }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { connectionError, refresh } = useApp();

  return (
    <div className={`wcims-shell ${collapsed ? 'is-sidebar-collapsed' : ''}`}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {mobileOpen && (
        <div
          className="wcims-mobile-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="wcims-content-col">
        <Header
          onOpenMobileMenu={() => setMobileOpen(true)}
          onLogout={onLogout}
        />
        {connectionError && (
          <div className="wcims-alert wcims-alert-error wcims-connection-banner" role="alert">
            <AlertCircle size={16} />
            <span>{connectionError}</span>
            <button type="button" className="wcims-btn-link" onClick={refresh}>
              Retry
            </button>
          </div>
        )}
        <main className="wcims-main">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
