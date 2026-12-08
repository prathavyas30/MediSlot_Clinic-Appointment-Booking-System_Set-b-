import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user?.role)) {
    const fallbackPath = user?.role === 'doctor' ? '/doctor' : '/book';
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}
