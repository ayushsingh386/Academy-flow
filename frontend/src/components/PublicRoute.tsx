import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

/**
 * PublicRoute — wraps routes that should NOT be shown to authenticated users
 * (landing page, login, signup). If the user is already logged in they are
 * redirected to their home page immediately.
 */
const PublicRoute: React.FC = () => {
  const { user, role, loading } = useAuth();

  // Wait for auth state to resolve before deciding
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-slate-400 text-sm animate-pulse">Loading AcademyFlow...</p>
        </div>
      </div>
    );
  }

  if (user) {
    // Send each role to their natural home
    if (role === 'super_admin') return <Navigate to="/super-admin" replace />;
    if (role === 'Coach') return <Navigate to="/availability" replace />;
    if (role === 'Parent') return <Navigate to="/parent" replace />;
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default PublicRoute;
