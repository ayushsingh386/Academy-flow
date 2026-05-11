import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface ProtectedRouteProps {
  allowedRoles?: ('Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Parent' | 'super_admin')[];
  requiredPermission?: string;
}


const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, requiredPermission }) => {
  const { user, role, academy, loading, permissions } = useAuth();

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
  
  // Permission Check for Staff
  if (requiredPermission && role !== 'Owner') {
    const hasBasePermission = permissions?.includes(requiredPermission);
    const hasGranularPermission = permissions?.some(p => p.startsWith(`${requiredPermission}:`));
    const hasWildcard = permissions?.includes('*');

    if (!hasBasePermission && !hasGranularPermission && !hasWildcard) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  // SaaS Guard for Owners
  if (role === 'Owner') {
    // 1. Missing Academy Check - If no academy is found for an Owner, redirect to setup/pricing
    // if (!academy) {
    //   return <Navigate to="/pricing" replace />;
    // }

    // 2. Status Check - Only block if explicitly suspended or rejected
    const status = academy?.status;
    if (status === 'suspended' || status === 'rejected') {
      return <Navigate to="/onboarding/pending" replace />;
    }

    // 2. Subscription & Trial Check
    // Removed mandatory pricing redirect as per user request to allow direct dashboard access
    /*
    const subStatus = academy?.subscription_status;
    const trialExpiry = academy?.trial_expires_at;

    if (subStatus === 'none' || subStatus === 'expired') {
      return <Navigate to="/pricing" replace />;
    }

    if (subStatus === 'trial') {
      if (!trialExpiry) {
         return <Navigate to="/pricing" replace />;
      }
      
      const isExpired = new Date(trialExpiry) < new Date();
      if (isExpired) {
        return <Navigate to="/pricing" replace />;
      }
    }
    */
  }

  return <Outlet />;
};

export default ProtectedRoute;
