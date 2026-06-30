import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface ProtectedRouteProps {
  allowedRoles?: ('Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Manager' | 'Student' | 'Parent' | 'super_admin')[];
  requiredPermission?: string;
}


const ROLE_DEFAULTS: Record<string, string[]> = {
  'Admin': [
    'Dashboard', 'Leads', 'Demo Management', 'Automation', 'Messages', 'Students', 
    'Batches', 'Attendance', 'Sessions', 'Homework', 'Coaches', 'Coach Intelligence', 
    'Staff Members', 'Fees & Payments', 'Academy Plan', 'Syllabus', 'Reports', 
    'Extra Sessions', 'Availability', 'Enrollments', 'Managers'
  ],
  'Manager': [
    'Dashboard', 'Dashboard: Stats', 'Dashboard: Operations', 'Dashboard: Analytics', 'Dashboard: Tasks',
    'Branches', 'Levels', 'Batches', 'Coaches', 'Students', 'Fees & Payments', 'Enrollments', 'Sessions', 'Calendar', 'Reports'
  ],
  'Sales Person': ['Leads', 'Demo Management', 'Messages', 'Automation', 'Dashboard', 'Enrollments', 'Managers'],
  'Coach': ['Students', 'Batches', 'Attendance', 'Sessions', 'Homework', 'Syllabus', 'Extra Sessions', 'Coach Intelligence', 'Availability', 'Enrollments'],
  'Student': ['Dashboard', 'Sessions', 'Calendar', 'Enrollments', 'Reports', 'Payments', 'Wallet', 'Homework', 'Attendance', 'Syllabus'],
  'Parent': ['Homework', 'Attendance', 'Syllabus']
};

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, requiredPermission }) => {
  const { user, role, academy, loading, permissions: userPermissions } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
    </div>;
  }

  // Redirect Coaches away from Dashboard if they end up there
  if (role === 'Coach' && window.location.pathname === '/dashboard') {
    return <Navigate to="/availability" replace />;
  }

  // Super Admin Bypass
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
  if (requiredPermission && (role as string) !== 'Owner') {
    const effectivePermissions = userPermissions && userPermissions.length > 0 
      ? userPermissions 
      : (role ? ROLE_DEFAULTS[role] : []);

    const hasBasePermission = effectivePermissions?.includes(requiredPermission);
    const hasGranularPermission = effectivePermissions?.some(p => p.startsWith(`${requiredPermission}:`));
    const hasWildcard = effectivePermissions?.includes('*');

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
