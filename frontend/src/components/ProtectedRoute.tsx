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
    
    // 1. Missing Academy Check - If no academy is found for an Owner, redirect to setup/pricing
    if (!academy) {
      return <Navigate to="/pricing" replace />;
    }

    // 2. Status Check - Only block if explicitly suspended or rejected
    const status = academy.status;
    if (status === 'suspended' || status === 'rejected') {
      return <Navigate to="/onboarding/pending" replace />;
    }

    // 2. Subscription & Trial Check
    const subStatus = academy?.subscription_status;
    const trialExpiry = academy?.trial_expires_at;

    if (subStatus === 'none' || subStatus === 'expired') {
      return <Navigate to="/pricing" replace />;
    }

    if (subStatus === 'trial') {
      if (!trialExpiry) {
         // If for some reason trial date is missing, treat as expired to be safe
         return <Navigate to="/pricing" replace />;
      }
      
      const isExpired = new Date(trialExpiry) < new Date();
      if (isExpired) {
        return <Navigate to="/pricing" replace />;
      }
    }
  }

  return <Outlet />;
};

export default ProtectedRoute;
