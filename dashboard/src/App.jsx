import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import logo from './assets/wamma-logo.png';
import { useAdmin } from './hooks/useAdmin';
import './App.css';
import './styles/admin.css';

import DashboardLayout from './components/DashboardLayout';
import LoginPage from './pages/auth/LoginPage';
import CompanySelectPage from './pages/auth/CompanySelectPage';
import DashboardHome from './pages/dashboard/DashboardHome';
import ProjectsPage from './pages/projects/ProjectsPage';
import InventoryPage from './pages/inventory/InventoryPage';
import StockPage from './pages/inventory/StockPage';
import ProcurementPage from './pages/inventory/ProcurementPage';
import MaterialRequestsPage from './pages/requests/MaterialRequestsPage';
import OrganizationPage from './pages/organization/OrganizationPage';
import AttendancePage from './pages/attendance/AttendancePage';
import FinancePage from './pages/finance/FinancePage';
import ReportsPage from './pages/reports/ReportsPage';
import SettingsPage from './pages/settings/SettingsPage';

function FullScreenLoader({ message }) {
  return (
    <div className="adm-login-page" style={{ minHeight: '100vh' }}>
      <div
        style={{
          margin: 'auto',
          textAlign: 'center',
          color: '#fff',
          fontFamily: 'inherit',
        }}
      >
        <div className="adm-login-logo" style={{ margin: '0 auto 16px', width: 64 }}>
          <img src={logo} alt="Wamma logo" />
        </div>
        <h2 style={{ margin: 0, fontSize: 20 }}>{message}</h2>
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, activeCompanyId } = useAdmin();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!activeCompanyId) return <Navigate to="/select-company" replace />;
  return <Outlet />;
}

function App() {
  const { isAuthenticated, activeCompanyId, initializing, logout } = useAdmin();

  if (initializing) {
    return <FullScreenLoader message="Connecting to Wamma IMS..." />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to={activeCompanyId ? '/' : '/select-company'} replace />
            ) : (
              <LoginPage />
            )
          }
        />

        <Route
          path="/select-company"
          element={
            isAuthenticated ? <CompanySelectPage /> : <Navigate to="/login" replace />
          }
        />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout onLogout={logout} />}>
            <Route index element={<DashboardHome />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="inventory/stock" element={<StockPage />} />
            <Route path="inventory/procurement" element={<ProcurementPage />} />
            <Route path="material-requests" element={<MaterialRequestsPage />} />
            <Route path="organization" element={<OrganizationPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route
          path="*"
          element={
            <Navigate
              to={isAuthenticated ? (activeCompanyId ? '/' : '/select-company') : '/login'}
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
