import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import wammaLogo from './assets/wamma-logo.png';
import { useApp } from './hooks/useApp';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './routes/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import CompanySelectPage from './pages/CompanySelectPage';
import DashboardPage from './pages/DashboardPage';
import RequestsPage from './pages/RequestsPage';
import ProjectsPage from './pages/ProjectsPage';
import InventoryPage from './pages/InventoryPage';
import ProcurementPage from './pages/ProcurementPage';
import AuditLogPage from './pages/AuditLogPage';
import SettingsPage from './pages/SettingsPage';
import AttendancePage from './pages/AttendancePage';
import OrganizationPage from './pages/OrganizationPage';
import FinancePage from './pages/FinancePage';
import ReportsPage from './pages/ReportsPage';
import ProfilePage from './pages/ProfilePage';
import CompanyAdminPage from './pages/CompanyAdminPage';
import './styles/requests.css';
import ToastContainer from './components/ToastContainer';
import './styles/app.css';

function FullScreenLoader({ message }) {
  return (
    <div className="wcims-login-page">
      <div
        style={{
          margin: 'auto',
          textAlign: 'center',
          color: '#fff',
        }}
      >
        <div className="wcims-login-logo-box" style={{ margin: '0 auto 16px', width: 64 }}>
          <img src={wammaLogo} alt="Wamma logo" />
        </div>
        <h2 style={{ margin: 0, fontSize: 20 }}>{message}</h2>
      </div>
    </div>
  );
}

function App() {
  const { isAuthenticated, isSystemAdmin, activeCompanyId, initializing, logout } = useApp();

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
          element={isAuthenticated ? <CompanySelectPage /> : <Navigate to="/login" replace />}
        />

        <Route
          path="/company-admin"
          element={
            isAuthenticated && isSystemAdmin ? (
              <AppLayout onLogout={logout} />
            ) : (
              <Navigate
                to={isAuthenticated ? (activeCompanyId ? '/' : '/select-company') : '/login'}
                replace
              />
            )
          }
        >
          <Route index element={<CompanyAdminPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout onLogout={logout} />}>
            <Route index element={<DashboardPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="procurement" element={<ProcurementPage />} />
            <Route path="audit-log" element={<AuditLogPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="organization" element={<OrganizationPage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="profile" element={<ProfilePage />} />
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
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
