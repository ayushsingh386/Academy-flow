import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { LeadProvider } from './context/LeadProvider';
import { AlertProvider } from './context/AlertProvider';
import { ToastProvider } from './context/ToastProvider';
import ToastContainer from './components/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import Layout from './components/Layout';
import Unauthorized from './components/Unauthorized';
import SmoothScroll from './components/SmoothScroll';

// --- Loading Component ---
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-950">
    <div className="flex flex-col items-center gap-4">
      <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
      <p className="text-slate-400 text-sm animate-pulse">Loading AcademyFlow...</p>
    </div>
  </div>
);

// --- Lazy Loaded Pages ---
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const LeadsPage = lazy(() => import('./pages/LeadsPage'));
const DemosPage = lazy(() => import('./pages/DemosPage'));
const StudentsPage = lazy(() => import('./pages/StudentsPage'));
const BatchesPage = lazy(() => import('./pages/BatchesPage'));
const SyllabusPage = lazy(() => import('./pages/SyllabusPage'));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage'));
const FeeRemindersPage = lazy(() => import('./pages/FeeRemindersPage'));
const StudentProfile = lazy(() => import('./pages/StudentProfile'));
const DashboardPage = lazy(() => import('./pages/Dashboard'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PaymentSuccessPage = lazy(() => import('./pages/PaymentSuccessPage'));
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'));
const CommunicationsPage = lazy(() => import('./pages/CommunicationsPage'));
const AutomationPage = lazy(() => import('./pages/AutomationPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ParentPortalPage = lazy(() => import('./pages/ParentPortalPage'));
const AttendanceCheckInPage = lazy(() => import('./pages/AttendanceCheckInPage'));
const AttendancePage = lazy(() => import('./pages/AttendancePage'));
const ExtraSessionsPage = lazy(() => import('./pages/ExtraSessionsPage'));
const EmergencyLogPage = lazy(() => import('./pages/EmergencyLogPage'));
const CoachesPage = lazy(() => import('./pages/CoachesPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const AccessPendingPage = lazy(() => import('./pages/AccessPendingPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const CoachAvailabilityPage = lazy(() => import('./pages/CoachAvailabilityPage'));
const BranchesPage = lazy(() => import('./pages/BranchesPage'));

// Super Admin Pages
const SuperAdminLayout = lazy(() => import('./pages/super-admin/SuperAdminLayout'));
const SuperAdminDashboard = lazy(() => import('./pages/super-admin/Dashboard'));
const SuperAdminAcademies = lazy(() => import('./pages/super-admin/Academies'));
const SuperAdminUsers = lazy(() => import('./pages/super-admin/Users'));
const SuperAdminBilling = lazy(() => import('./pages/super-admin/Billing'));
const SuperAdminCommunications = lazy(() => import('./pages/super-admin/Communications'));
const SuperAdminLogs = lazy(() => import('./pages/super-admin/Logs'));
const SuperAdminSettings = lazy(() => import('./pages/super-admin/Settings'));

/**
 * App Providers Wrapper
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
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Auth-aware Public Routes — redirect logged-in users away */}
          <Route element={<PublicRoute />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          {/* Always-public Routes */}
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/onboarding/pending" element={<AccessPendingPage />} />
          <Route path="/payment-success" element={<PaymentSuccessPage />} />
          
          <Route path="/attend" element={<AttendanceCheckInPage />} />
          <Route path="/attend/:pin" element={<AttendanceCheckInPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/parent" element={<ParentPortalPage />} />
          </Route>

          {/* Academy Roles Area */}
          <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
            <Route element={<Layout><Outlet /></Layout>}>
              
              <Route element={<ProtectedRoute requiredPermission="Dashboard" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Staff Members" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/staff" element={<Navigate to="/settings?tab=users" replace />} />
              </Route>
              
              <Route element={<ProtectedRoute requiredPermission="Reports" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/reports" element={<ReportsPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Batches" allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person']} />}>
                <Route path="/batches" element={<BatchesPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Coaches" allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person']} />}>
                <Route path="/coaches" element={<CoachesPage />} />
              </Route>
              
              <Route path="/settings" element={<SettingsPage />} />
              
              <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin']} />}>
                <Route path="/branches" element={<BranchesPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Academy Plan" allowedRoles={['Owner']} />}>
                <Route path="/subscription" element={<Navigate to="/settings?tab=billing" replace />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Fees & Payments" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/payments" element={<PaymentsPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Fees & Payments" allowedRoles={['Owner', 'Admin']} />}>
                <Route path="/admin/fee-reminders" element={<FeeRemindersPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Attendance" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/attendance-monthly" element={<AttendancePage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Messages" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/communications" element={<CommunicationsPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Automation" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/automation" element={<AutomationPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Emergency Logs" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/emergency-log" element={<EmergencyLogPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Students" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/students" element={<StudentsPage />} />
                <Route path="/students/:id" element={<StudentProfile />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Syllabus" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/syllabus" element={<SyllabusPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Homework" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/assignments" element={<AssignmentsPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Extra Sessions" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/extra-sessions" element={<ExtraSessionsPage />} />
              </Route>



              <Route element={<ProtectedRoute requiredPermission="Leads" allowedRoles={['Owner', 'Admin', 'Sales Person']} />}>
                <Route path="/leads" element={<LeadsPage />} />
              </Route>
              
              <Route element={<ProtectedRoute requiredPermission="Demo Management" allowedRoles={['Owner', 'Admin', 'Sales Person']} />}>
                <Route path="/demos" element={<DemosPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Availability" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/availability" element={<CoachAvailabilityPage />} />
              </Route>

            </Route>
          </Route>

          {/* Super Admin Area */}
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
          
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </AppProviders>
  );
};

export default App;
