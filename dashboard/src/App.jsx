import { useCallback, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import "./App.css";
import api, {
  TOKEN_KEY,
  UNAUTHORIZED_EVENT,
  clearAccessToken,
  clearRememberedCompany,
  getAccessToken,
  getRememberedCompany,
  getUserWithAdminFlag,
  setAccessToken,
  setRememberedCompany,
} from "./services/api";
import { AdminProvider } from "./context/AdminContext";

import DashboardLayout from "./components/DashboardLayout";
import DashboardHome from "./pages/dashboard/DashboardHome";
import LoginPage from "./pages/auth/LoginPage";
import CompanySelectPage from "./pages/auth/CompanySelectPage";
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

function ProtectedRoute({ token, checkingSession, needsCompanySelection }) {
  if (checkingSession) {
    return <div className="auth-loading">Verifying session...</div>;
  }

  if (needsCompanySelection) {
    return <Navigate to="/select-company" replace />;
  }

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function App() {
  const [token, setToken] = useState(() => getAccessToken());
  const [verifying, setVerifying] = useState(() => Boolean(getAccessToken()));
  const [memberships, setMemberships] = useState([]);
  const [activeCompany, setActiveCompany] = useState(() =>
    getRememberedCompany()
  );
  const [activeCompanyId, setActiveCompanyId] = useState(
    () => getRememberedCompany()?.company_id ?? null
  );
  const rememberRef = useRef(Boolean(window.localStorage.getItem(TOKEN_KEY)));

  const checkingSession = Boolean(token) && verifying;
  const needsCompanySelection =
    Boolean(token) && !verifying && !activeCompanyId && memberships.length > 0;

  const clearSession = useCallback(() => {
    clearAccessToken();
    clearRememberedCompany();
    setToken(null);
    setVerifying(false);
    setMemberships([]);
    setActiveCompany(null);
    setActiveCompanyId(null);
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
        const profile = response.data?.data;
        const user = getUserWithAdminFlag(profile);

        if (user.isSystemAdmin !== true) {
          throw new Error("Administrator access required.");
        }

        const profileMemberships = Array.isArray(profile?.memberships)
          ? profile.memberships
          : [];
        const companyId =
          profile?.activeCompanyId !== null &&
          profile?.activeCompanyId !== undefined
            ? String(profile.activeCompanyId)
            : null;
        const company =
          profile?.activeCompany ||
          profileMemberships.find(
            (membership) => String(membership.company_id) === companyId
          ) ||
          null;

        if (!active) return;

        setMemberships(profileMemberships);
        setActiveCompanyId(companyId);
        setActiveCompany(company);
        if (company) setRememberedCompany(company, rememberRef.current);
        setVerifying(false);
      } catch {
        if (active) clearSession();
      }
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const handleLogin = (newToken, remember = false, payload = {}) => {
    rememberRef.current = remember;
    clearRememberedCompany();
    setActiveCompany(null);
    setActiveCompanyId(null);
    setMemberships(
      Array.isArray(payload.memberships) ? payload.memberships : []
    );
    setAccessToken(newToken, remember);
    setVerifying(true);
    setToken(newToken);
    return {
      needsCompanySelection:
        Array.isArray(payload.memberships) && payload.memberships.length > 0,
    };
  };

  const selectCompany = useCallback(
    async (companyId) => {
      const response = await api.post("/auth/select-company", {
        companyId: Number(companyId),
      });
      const payload = response.data?.data;

      if (!payload?.accessToken) {
        throw new Error("Company selection returned an invalid response.");
      }

      const company =
        payload.activeCompany ||
        memberships.find(
          (membership) => String(membership.company_id) === String(companyId)
        ) ||
        null;

      setRememberedCompany(company, rememberRef.current);
      setActiveCompany(company);
      setActiveCompanyId(
        company ? String(company.company_id) : String(companyId)
      );
      setAccessToken(payload.accessToken, rememberRef.current);
      setVerifying(true);
      setToken(payload.accessToken);
      return company;
    },
    [memberships]
  );

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      clearSession();
    }
  };

  const redirectTarget = !token
    ? "/login"
    : needsCompanySelection
      ? "/select-company"
      : "/";

  return (
    <AdminProvider
      onSessionExpired={clearSession}
      activeCompany={activeCompany}
    >
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              checkingSession ? (
                <div className="auth-loading">Verifying session...</div>
              ) : token ? (
                <Navigate to={redirectTarget} replace />
              ) : (
                <LoginPage onLogin={handleLogin} />
              )
            }
          />

          <Route
            path="/select-company"
            element={
              checkingSession ? (
                <div className="auth-loading">Verifying session...</div>
              ) : !token ? (
                <Navigate to="/login" replace />
              ) : !needsCompanySelection ? (
                <Navigate to="/" replace />
              ) : (
                <CompanySelectPage
                  memberships={memberships}
                  activeCompanyId={activeCompanyId}
                  onSelectCompany={selectCompany}
                  onLogout={handleLogout}
                />
              )
            }
          />

          <Route
            element={
              <ProtectedRoute
                token={token}
                checkingSession={checkingSession}
                needsCompanySelection={needsCompanySelection}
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

          <Route path="*" element={<Navigate to={redirectTarget} replace />} />
        </Routes>
      </BrowserRouter>
    </AdminProvider>
  );
}

export default App;
