import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../hooks/useApp';

export default function ProtectedRoute() {
  const { isAuthenticated } = useApp();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
