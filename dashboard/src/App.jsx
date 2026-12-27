import { useCallback, useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import "./App.css";
import api, {
  UNAUTHORIZED_EVENT,
  clearAccessToken,
  getAccessToken,
  getUserWithAdminFlag,
  setAccessToken,
} from "./services/api";
import { AdminProvider } from "./context/AdminContext";

import DashboardLayout from "./components/DashboardLayout";
import DashboardHome from "./pages/dashboard/DashboardHome";
import LoginPage from "./pages/auth/LoginPage";
import ProjectsPage from "./pages/projects/ProjectsPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import StockPage from "./pages/inventory/StockPage";
import ProcurementPage from "./pages/inventory/ProcurementPage";
import MaterialRequestsPage from "./pages/requests/MaterialRequestsPage";
import OrganizationPage from "./pages/organization/OrganizationPage";
import AttendancePage from "./pages/attendance/AttendancePage";
import FinancePage from "./pages/finance/FinancePage";
import ReportsPage from "./pages/reports/ReportsPage";
import SettingsPage from "./pages/settings/SettingsPage";

function ProtectedRoute({ token, checkingSession }) {
  if (checkingSession) {
    return <div className="auth-loading">Verifying session...</div>;
  }

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function App() {
  const [token, setToken] = useState(() => getAccessToken());
  const [verifying, setVerifying] = useState(() => Boolean(getAccessToken()));
  const checkingSession = Boolean(token) && verifying;

  const clearSession = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setVerifying(false);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    if (!token) return undefined;

    const verifySession = async () => {
      try {
        const response = await api.get("/auth/me");
        const user = getUserWithAdminFlag(response.data?.data);

        if (user.isSystemAdmin !== true) {
          throw new Error("Administrator access required.");
        }

        if (active) setVerifying(false);
      } catch {
        if (active) clearSession();
      }
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const handleLogin = (newToken, remember = false) => {
    setAccessToken(newToken, remember);
    setVerifying(true);
    setToken(newToken);
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      clearSession();
    }
  };

  return (
    <AdminProvider onSessionExpired={clearSession}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              checkingSession ? (
                <div className="auth-loading">Verifying session...</div>
              ) : token ? (
                <Navigate to="/" replace />
              ) : (
                <LoginPage onLogin={handleLogin} />
              )
            }
          />

          <Route
            element={
              <ProtectedRoute
                token={token}
                checkingSession={checkingSession}
              />
            }
          >
            <Route element={<DashboardLayout onLogout={handleLogout} />}>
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
            element={<Navigate to={token ? "/" : "/login"} replace />}
          />
        </Routes>
      </BrowserRouter>
    </AdminProvider>
  );
}

export default App;
