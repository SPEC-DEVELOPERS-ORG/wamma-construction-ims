import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../hooks/useApp';

export default function ProtectedRoute() {
  const { isAuthenticated, activeCompanyId } = useApp();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!activeCompanyId) {
    return <Navigate to="/select-company" replace />;
  }

  return <Outlet />;
}
