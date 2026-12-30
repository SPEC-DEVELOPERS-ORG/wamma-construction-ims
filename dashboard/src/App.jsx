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

function ProtectedRoute({
  token,
  checkingSession,
  needsCompanySelection,
  noWorkspace,
}) {
  if (checkingSession) {
    return <div className="auth-loading">Verifying session...</div>;
  }

  if (needsCompanySelection) {
    return <Navigate to="/select-company" replace />;
  }

  if (noWorkspace) {
    return <Navigate to="/no-workspace" replace />;
  }

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function SessionErrorPage({ message, onRetry, onLogout }) {
  return (
    <div className="auth-loading">
      <p role="alert">{message}</p>
      <div>
        <button type="button" onClick={onRetry}>Retry</button>
        <button type="button" onClick={onLogout}>Sign out</button>
      </div>
    </div>
  );
}

function NoWorkspacePage({ onLogout }) {
  return (
    <div className="auth-loading">
      <p>No company workspace is assigned to this account.</p>
      <p>Ask a system administrator to assign a company membership, then sign in again.</p>
      <button type="button" onClick={onLogout}>Sign out</button>
    </div>
  );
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
  const [sessionError, setSessionError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const rememberRef = useRef(Boolean(window.localStorage.getItem(TOKEN_KEY)));
  const sessionGenerationRef = useRef(0);

  const checkingSession = Boolean(token) && verifying;
  const needsCompanySelection =
    Boolean(token) &&
    !verifying &&
    !sessionError &&
    !activeCompanyId &&
    memberships.length > 0;
  const noWorkspace =
    Boolean(token) &&
    !verifying &&
    !sessionError &&
    !activeCompanyId &&
    memberships.length === 0;

  const clearSession = useCallback(() => {
    sessionGenerationRef.current += 1;
    clearAccessToken();
    clearRememberedCompany();
    setToken(null);
    setVerifying(false);
    setMemberships([]);
    setActiveCompany(null);
    setActiveCompanyId(null);
    setSessionError("");
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [clearSession]);

  const verifySession = useCallback(
    async (tokenToVerify) => {
      const generation = sessionGenerationRef.current;
      try {
        const response = await api.get("/auth/me");
        const profile = response.data?.data;
        const user = getUserWithAdminFlag(profile);

        if (user.isSystemAdmin !== true) {
          throw Object.assign(new Error("Administrator access required."), {
            status: 403,
          });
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

        if (
          sessionGenerationRef.current !== generation ||
          getAccessToken() !== tokenToVerify
        ) {
          return;
        }

        setMemberships(profileMemberships);
        setActiveCompanyId(companyId);
        setActiveCompany(company);
        if (company) setRememberedCompany(company, rememberRef.current);
        else clearRememberedCompany();
        setSessionError("");
        setVerifying(false);
      } catch (err) {
        if (
          sessionGenerationRef.current !== generation ||
          getAccessToken() !== tokenToVerify
        ) {
          return;
        }

        const status = err?.response?.status ?? err?.status;
        if (status === 401 || status === 403) {
          clearSession();
          return;
        }

        // Preserve established session on transient/server errors.
        setSessionError(
          err?.response?.data?.message ||
            err?.message ||
            "Unable to verify your session. Check your connection and retry."
        );
        setVerifying(false);
      }
    },
    [clearSession]
  );

  useEffect(() => {
    if (!token) return undefined;
    verifySession(token);
    return undefined;
  }, [token, verifySession]);

  const handleLogin = (newToken, remember = false, payload = {}) => {
    sessionGenerationRef.current += 1;
    rememberRef.current = remember;
    clearRememberedCompany();
    setSessionError("");
    setPasswordNotice("");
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
      const generation = sessionGenerationRef.current;
      const requestToken = getAccessToken();
      const response = await api.post("/auth/select-company", {
        companyId: Number(companyId),
      });
      const payload = response.data?.data;

      if (!payload?.accessToken) {
        throw new Error("Company selection returned an invalid response.");
      }

      // Ignore stale completions (logout/session expiry happened meanwhile).
      if (
        generation !== sessionGenerationRef.current ||
        getAccessToken() !== requestToken
      ) {
        return null;
      }

      const company =
        payload.activeCompany ||
        memberships.find(
          (membership) => String(membership.company_id) === String(companyId)
        ) ||
        null;

      setSessionError("");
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
    sessionGenerationRef.current += 1;
    setPasswordNotice("");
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
      : noWorkspace
        ? "/no-workspace"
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
                <LoginPage onLogin={handleLogin} passwordNotice={passwordNotice} />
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
              ) : needsCompanySelection ? (
                <CompanySelectPage
                  memberships={memberships}
                  activeCompanyId={activeCompanyId}
                  onSelectCompany={selectCompany}
                  onLogout={handleLogout}
                />
              ) : (
                <Navigate to={redirectTarget} replace />
              )
            }
          />

          <Route
            path="/session-error"
            element={
              !token ? (
                <Navigate to="/login" replace />
              ) : sessionError ? (
                <SessionErrorPage
                  message={sessionError}
                  onRetry={() => {
                    setSessionError("");
                    setVerifying(true);
                    verifySession(getAccessToken());
                  }}
                  onLogout={handleLogout}
                />
              ) : (
                <Navigate to={redirectTarget} replace />
              )
            }
          />

          <Route
            path="/no-workspace"
            element={
              checkingSession ? (
                <div className="auth-loading">Verifying session...</div>
              ) : !token ? (
                <Navigate to="/login" replace />
              ) : noWorkspace ? (
                <NoWorkspacePage onLogout={handleLogout} />
              ) : (
                <Navigate to={redirectTarget} replace />
              )
            }
          />

          <Route
            element={
              sessionError ? (
                <Navigate to="/session-error" replace />
              ) : (
                <ProtectedRoute
                  token={token}
                  checkingSession={checkingSession}
                  needsCompanySelection={needsCompanySelection}
                  noWorkspace={noWorkspace}
                />
              )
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
              <Route
                path="settings"
                element={
                  <SettingsPage
                    onLogout={handleLogout}
                    onPasswordChanged={setPasswordNotice}
                  />
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to={redirectTarget} replace />} />
        </Routes>
      </BrowserRouter>
    </AdminProvider>
  );
}

export default App;
