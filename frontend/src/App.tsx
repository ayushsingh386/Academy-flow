import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { LeadProvider } from './context/LeadProvider';
import { AlertProvider } from './context/AlertProvider';
import { ToastProvider } from './context/ToastProvider';
import ToastContainer from './components/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Unauthorized from './components/Unauthorized';
import SmoothScroll from './components/SmoothScroll';

// Pages
import Login from './pages/Login';
import Signup from './pages/Signup';
import LeadsPage from './pages/LeadsPage';
import DemosPage from './pages/DemosPage';
import StudentsPage from './pages/StudentsPage';
import BatchesPage from './pages/BatchesPage';
import SyllabusPage from './pages/SyllabusPage';
import PaymentsPage from './pages/PaymentsPage';
import StudentProfile from './pages/StudentProfile';
import DashboardPage from './pages/Dashboard';
import SettingsPage from './pages/SettingsPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import AssignmentsPage from './pages/AssignmentsPage';
import CommunicationsPage from './pages/CommunicationsPage';
import AutomationPage from './pages/AutomationPage';
import ReportsPage from './pages/ReportsPage';
import ParentPortalPage from './pages/ParentPortalPage';
import AttendanceCheckInPage from './pages/AttendanceCheckInPage';
// Phase 2 — Student ERP
import AttendancePage from './pages/AttendancePage';
import ExtraSessionsPage from './pages/ExtraSessionsPage';
import EmergencyLogPage from './pages/EmergencyLogPage';
import CoachesPage from './pages/CoachesPage';
import LandingPage from './pages/LandingPage';
import AccessPendingPage from './pages/AccessPendingPage';
import PricingPage from './pages/PricingPage';

// Super Admin Pages
import SuperAdminLayout from './pages/super-admin/SuperAdminLayout';
import SuperAdminDashboard from './pages/super-admin/Dashboard';
import SuperAdminAcademies from './pages/super-admin/Academies';
import SuperAdminUsers from './pages/super-admin/Users';
import SuperAdminBilling from './pages/super-admin/Billing';
import SuperAdminCommunications from './pages/super-admin/Communications';
import SuperAdminLogs from './pages/super-admin/Logs';
import SuperAdminSettings from './pages/super-admin/Settings';


/**
 * App Providers Wrapper
 * Simplifies the main App component by flattening the context provider tree
 */
const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <AlertProvider>
          <LeadProvider>
            <SmoothScroll>
              {children}
            </SmoothScroll>
            <ToastContainer />
          </LeadProvider>
        </AlertProvider>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

const App: React.FC = () => {
  return (
    <AppProviders>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/onboarding/pending" element={<AccessPendingPage />} />
        <Route path="/payment-success" element={<PaymentSuccessPage />} />
        {/* Public PIN-based attendance check-in — no auth required */}
        <Route path="/attend" element={<AttendanceCheckInPage />} />
        <Route path="/attend/:pin" element={<AttendanceCheckInPage />} />
        {/* Parent Portal — auth required but separate layout */}
        <Route element={<ProtectedRoute />}>
          <Route path="/parent" element={<ParentPortalPage />} />
        </Route>

        {/* Global Authenticated Area - Standard Academy Roles */}
        <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
          <Route element={<Layout><Outlet /></Layout>}>
            
            {/* OWNER & ADMIN ACCESS: Dashboard, Staff, Reports */}
            <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin']} />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/staff" element={<Navigate to="/settings?tab=users" replace />} />
              <Route path="/reports" element={<ReportsPage />} />
            </Route>

            {/* SHARED ACCESS: Batches, Coaches, Settings (Used by Coach, Admin, Sales, Owner) */}
            <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person']} />}>
              <Route path="/batches" element={<BatchesPage />} />
              <Route path="/coaches" element={<CoachesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            {/* OWNER ONLY: Subscription */}
            <Route element={<ProtectedRoute allowedRoles={['Owner']} />}>
              <Route path="/subscription" element={<Navigate to="/settings?tab=billing" replace />} />
            </Route>

            {/* ADMIN ACCESS: Payments, Attendance, Students, Coaches, Extra Sessions, Communications */}
            <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin']} />}>
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/attendance-monthly" element={<AttendancePage />} />
              <Route path="/communications" element={<CommunicationsPage />} />
              <Route path="/automation" element={<AutomationPage />} />
              <Route path="/emergency-log" element={<EmergencyLogPage />} />
            </Route>

            {/* COACH ACCESS: Coach Section, Student Section, Batch Management */}
            <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Coach']} />}>
              <Route path="/students" element={<StudentsPage />} />
              <Route path="/students/:id" element={<StudentProfile />} />
              <Route path="/syllabus" element={<SyllabusPage />} />
              <Route path="/assignments" element={<AssignmentsPage />} />
              <Route path="/extra-sessions" element={<ExtraSessionsPage />} />
            </Route>

            {/* SALES PERSON ACCESS: Leads, Demos, Batches, Coaches */}
            <Route element={<ProtectedRoute allowedRoles={['Owner', 'Sales Person']} />}>
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/demos" element={<DemosPage />} />
            </Route>

          </Route>
        </Route>

        {/* SUPER ADMIN PLATFORM AREA (Separate Layout) */}
        <Route element={<ProtectedRoute allowedRoles={['super_admin']} />}>
          <Route path="/super-admin" element={<SuperAdminLayout />}>
            <Route index element={<SuperAdminDashboard />} />
            <Route path="academies" element={<SuperAdminAcademies />} />
            <Route path="users" element={<SuperAdminUsers />} />
            <Route path="billing" element={<SuperAdminBilling />} />
            <Route path="broadcasts" element={<SuperAdminCommunications />} />
            <Route path="logs" element={<SuperAdminLogs />} />
            <Route path="settings" element={<SuperAdminSettings />} />
          </Route>
        </Route>
        
        {/* Catch-all Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AppProviders>
  );
};

export default App;
