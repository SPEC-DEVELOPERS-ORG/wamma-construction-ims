import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";

import "./App.css";
import api from "./services/api";

import DashboardLayout from "./components/DashboardLayout";
import DashboardHome from "./pages/dashboard/DashboardHome";
import LoginPage from "./pages/auth/LoginPage";
import ProjectsPage from "./pages/projects/ProjectsPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import StockPage from "./pages/inventory/StockPage";
import ProcurementPage from "./pages/inventory/ProcurementPage";

function ProtectedRoute({ token, checkingSession }) {
  if (checkingSession) {
    return <div className="auth-loading">Verifying session...</div>;
  }

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("accessToken")
  );

  const [checkingSession, setCheckingSession] = useState(
    () => Boolean(sessionStorage.getItem("accessToken"))
  );

  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setCheckingSession(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        const data = response.data.data;

        const isAdmin =
          data?.isSystemAdmin === true ||
          data?.user?.isSystemAdmin === true ||
          data?.user?.role === "administrator";

        if (!isAdmin) {
          throw new Error("Administrator access required.");
        }
      } catch {
        sessionStorage.removeItem("accessToken");
        setToken(null);
      } finally {
        setCheckingSession(false);
      }
    };

    verifySession();
  }, [token]);

  const handleLogin = (newToken) => {
    sessionStorage.setItem("accessToken", newToken);
    setCheckingSession(true);
    setToken(newToken);
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      sessionStorage.removeItem("accessToken");
      setToken(null);
    }
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            token ? (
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
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
