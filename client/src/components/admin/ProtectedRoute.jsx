import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-light-surface flex flex-col items-center justify-center gap-4 px-4"
      >
        <div className="w-12 h-12 rounded-md bg-light-primary border border-champagne-gold flex items-center justify-center animate-pulse">
          <Landmark className="w-6 h-6 text-champagne-gold" aria-hidden="true" />
        </div>
        <span className="font-label text-label-lg text-light-on-surface">
          Verifying owner session...
        </span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <Outlet />;
}
