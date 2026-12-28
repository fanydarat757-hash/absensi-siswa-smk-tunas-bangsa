import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedPortal({ requiredRole, loginPath, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Memuat sesi...
      </div>
    );
  }

  if (!user || user.role !== requiredRole) {
    return <Navigate to={loginPath} replace />;
  }

  return children;
}
