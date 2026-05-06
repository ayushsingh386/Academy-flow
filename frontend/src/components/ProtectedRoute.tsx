import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface ProtectedRouteProps {
  allowedRoles?: ('Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Parent' | 'super_admin')[];
}


const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const { user, role, academy, loading } = useAuth();

  if (loading) {
    return <div className="h-screen w-full flex items-center justify-center font-medium">Loading session...</div>;
  }

  // Super Admin Bypass - Must be BEFORE role checks to allow administrative cross-navigation
  if (role === 'super_admin') {
    return <Outlet />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && role && !allowedRoles.includes(role as any)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // SaaS Guard for Owners
  if (role === 'Owner') {
    
    // 1. Status Check - Redirect only if explicitly pending or suspended
    // If status is missing (due to DB sync), we assume approved to prevent blocking
    if (academy && academy.id !== '00000000-0000-0000-0000-000000000000') {
      const status = academy.status;
      if (status === 'pending' || status === 'suspended' || status === 'rejected') {
        return <Navigate to="/onboarding/pending" replace />;
      }
    }

    // 2. Subscription Check
    if (academy?.subscription_status === 'none') {
      return <Navigate to="/pricing" replace />;
    }

    if (academy?.subscription_status === 'trial') {
      const isExpired = new Date(academy.trial_expires_at || '') < new Date();
      if (isExpired) {
        return <Navigate to="/pricing" replace />;
      }
    }

    if (academy?.subscription_status === 'expired') {
      return <Navigate to="/pricing" replace />;
    }
  }

  return <Outlet />;
};

export default ProtectedRoute;
