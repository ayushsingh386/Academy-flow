import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { ThemeProvider } from './context/ThemeProvider';
import { LeadProvider } from './context/LeadProvider';
import { AlertProvider } from './context/AlertProvider';
import { ToastProvider } from './context/ToastProvider';
import ToastContainer from './components/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import Layout from './components/Layout';
import Unauthorized from './components/Unauthorized';
import SmoothScroll from './components/SmoothScroll';
import { fetchWithAuth } from './lib/api';
import { useAuth } from './hooks/useAuth';

// Modal imports for routing
import ImportLeadsModal from './components/ImportLeadsModal';
import ScrapeLeadsModal from './components/ScrapeLeadsModal';
import LeadProfileModal from './components/LeadProfileModal';
import AddPaymentModal from './components/AddPaymentModal';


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
const NewDemoPage = lazy(() => import('./pages/NewDemoPage'));
const StudentsPage = lazy(() => import('./pages/StudentsPage'));
const BatchesPage = lazy(() => import('./pages/BatchesPage'));
const NewBatchPage = lazy(() => import('./pages/NewBatchPage'));
const BatchDetailPage = lazy(() => import('./pages/BatchDetailPage'));
const SyllabusPage = lazy(() => import('./pages/SyllabusPage'));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage'));
const FeeRemindersPage = lazy(() => import('./pages/FeeRemindersPage'));
const EnrollmentsPage = lazy(() => import('./pages/EnrollmentsPage'));
const NewEnrollmentPage = lazy(() => import('./pages/NewEnrollmentPage'));
const StudentProfile = lazy(() => import('./pages/StudentProfile'));
const DashboardPage = lazy(() => import('./pages/Dashboard'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PaymentSuccessPage = lazy(() => import('./pages/PaymentSuccessPage'));
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'));
const CommunicationsPage = lazy(() => import('./pages/CommunicationsPage'));
const AutomationPage = lazy(() => import('./pages/AutomationPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const ParentPortalPage = lazy(() => import('./pages/ParentPortalPage'));
const StudentPortal = lazy(() => import('./pages/student/StudentPortal'));
const AttendanceCheckInPage = lazy(() => import('./pages/AttendanceCheckInPage'));
const AttendancePage = lazy(() => import('./pages/AttendancePage'));
const SessionsPage = lazy(() => import('./pages/SessionsPage'));
const ExtraSessionsPage = lazy(() => import('./pages/ExtraSessionsPage'));
const EmergencyLogPage = lazy(() => import('./pages/EmergencyLogPage'));
const CoachesPage = lazy(() => import('./pages/CoachesPage'));
const NewCoachPage = lazy(() => import('./pages/NewCoachPage'));
const ManagersPage = lazy(() => import('./pages/ManagersPage'));
const NewManagerPage = lazy(() => import('./pages/NewManagerPage'));
const StaffProfilePage = lazy(() => import('./pages/StaffProfilePage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const AccessPendingPage = lazy(() => import('./pages/AccessPendingPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const CoachAvailabilityPage = lazy(() => import('./pages/CoachAvailabilityPage'));
const BranchesPage = lazy(() => import('./pages/BranchesPage'));
const NewBranchPage = lazy(() => import('./pages/NewBranchPage'));
const LevelsPage = lazy(() => import('./pages/LevelsPage'));
const NewLevelPage = lazy(() => import('./pages/NewLevelPage'));
const CallLogPage = lazy(() => import('./pages/CallLogPage'));
const AtRiskStudentsPage = lazy(() => import('./pages/AtRiskStudentsPage'));
const AddStudentPage = lazy(() => import('./pages/AddStudentPage'));
const ImportStudentsPage = lazy(() => import('./pages/ImportStudentsPage'));
const EditStudentPage = lazy(() => import('./pages/EditStudentPage'));
const NewLeadPage = lazy(() => import('./pages/NewLeadPage'));
const NewHomeworkPage = lazy(() => import('./pages/NewHomeworkPage'));
const QuickAssignPage = lazy(() => import('./pages/QuickAssignPage'));

// Super Admin Pages
const SuperAdminLayout = lazy(() => import('./pages/super-admin/SuperAdminLayout'));
const SuperAdminDashboard = lazy(() => import('./pages/super-admin/Dashboard'));
const SuperAdminAcademies = lazy(() => import('./pages/super-admin/Academies'));
const SuperAdminUsers = lazy(() => import('./pages/super-admin/Users'));
const SuperAdminBilling = lazy(() => import('./pages/super-admin/Billing'));
const SuperAdminCommunications = lazy(() => import('./pages/super-admin/Communications'));
const SuperAdminLogs = lazy(() => import('./pages/super-admin/Logs'));
const SuperAdminSettings = lazy(() => import('./pages/super-admin/Settings'));

// --- Page wrappers for routed modals ---


const ImportLeadsPage = () => {
  const navigate = useNavigate();
  return <ImportLeadsModal isOpen={true} onClose={() => navigate('/leads')} isPage={true} />;
};

const ScrapeLeadsPage = () => {
  const navigate = useNavigate();
  return <ScrapeLeadsModal isOpen={true} onClose={() => navigate('/leads')} isPage={true} />;
};

const LeadProfilePage = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  return <LeadProfileModal isOpen={true} onClose={() => navigate('/leads')} leadId={id || ''} isPage={true} />;
};


const AddPaymentPage = () => {
  const navigate = useNavigate();
  return (
    <AddPaymentModal
      isOpen={true}
      onClose={() => navigate('/payments')}
      onSuccess={() => navigate('/payments')}
      isPage={true}
    />
  );
};

const EditPaymentPage = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [payment, setPayment] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetchWithAuth('/payments')
      .then((data: any) => {
        if (Array.isArray(data)) {
          const found = data.find((p: any) => p.id === id);
          if (found) {
            setPayment({
              id: found.id,
              student_id: found.student_id,
              studentName: found.students?.name || '',
              amount: found.amount,
              dueDate: found.due_date,
              status: found.status,
              reference_id: found.reference_id,
              notes: found.notes
            });
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="p-8 text-center text-slate-400">Loading payment details...</div>;
  }

  if (!payment) {
    return <div className="p-8 text-center text-rose-500">Payment record not found</div>;
  }

  return (
    <AddPaymentModal
      isOpen={true}
      onClose={() => navigate('/payments')}
      onSuccess={() => navigate('/payments')}
      payment={payment}
      isPage={true}
    />
  );
};



const NotFoundRedirect: React.FC = () => {
  const { user } = useAuth();
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/login" replace />;
};

/**
 * App Providers Wrapper
 */
const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <ThemeProvider>
          <AlertProvider>
            <LeadProvider>
              <SmoothScroll>
                {children}
              </SmoothScroll>
              <ToastContainer />
            </LeadProvider>
          </AlertProvider>
        </ThemeProvider>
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

          <Route element={<ProtectedRoute allowedRoles={['Parent']} />}>
            <Route path="/parent" element={<ParentPortalPage />} />
          </Route>

          {/* Academy Roles Area */}
          <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager', 'Student', 'Parent']} />}>
            <Route element={<Layout><Outlet /></Layout>}>
              
              <Route path="/student" element={<StudentPortal />} />

              <Route element={<ProtectedRoute requiredPermission="Dashboard" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager']} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Staff Members" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/staff" element={<Navigate to="/settings?tab=users" replace />} />
              </Route>
              
              <Route element={<ProtectedRoute requiredPermission="Reports" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager']} />}>
                <Route path="/reports" element={<ReportsPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Batches" allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person', 'Manager']} />}>
                <Route path="/batches" element={<BatchesPage />} />
                <Route path="/batches/add" element={<NewBatchPage />} />
                <Route path="/batches/:id/edit" element={<NewBatchPage />} />
                <Route path="/batches/:id" element={<BatchDetailPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Coaches" allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person', 'Manager']} />}>
                <Route path="/coaches" element={<CoachesPage />} />
                <Route path="/coaches/add" element={<NewCoachPage />} />
                <Route path="/coaches/:id/edit" element={<NewCoachPage />} />
                <Route path="/coaches/:id" element={<StaffProfilePage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Managers" allowedRoles={['Owner', 'Admin', 'Sales Person']} />}>
                <Route path="/managers" element={<ManagersPage />} />
                <Route path="/managers/add" element={<NewManagerPage />} />
                <Route path="/managers/:id/edit" element={<NewManagerPage />} />
                <Route path="/managers/:id" element={<StaffProfilePage />} />
              </Route>
              
              <Route path="/settings" element={<SettingsPage />} />
              
              <Route element={<ProtectedRoute allowedRoles={['Owner', 'Admin', 'Manager']} />}>
                <Route path="/branches" element={<BranchesPage />} />
                <Route path="/branches/new" element={<NewBranchPage />} />
                <Route path="/branches/:id/edit" element={<NewBranchPage />} />
                <Route path="/levels" element={<LevelsPage />} />
                <Route path="/levels/new" element={<NewLevelPage />} />
                <Route path="/levels/:id/edit" element={<NewLevelPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Academy Plan" allowedRoles={['Owner']} />}>
                <Route path="/subscription" element={<Navigate to="/settings?tab=billing" replace />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Fees & Payments" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager']} />}>
                <Route path="/payments" element={<PaymentsPage />} />
                <Route path="/payments/add" element={<AddPaymentPage />} />
                <Route path="/payments/:id/edit" element={<EditPaymentPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Fees & Payments" allowedRoles={['Owner', 'Admin']} />}>
                <Route path="/admin/fee-reminders" element={<FeeRemindersPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Enrollments" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager']} />}>
                <Route path="/enrollments" element={<EnrollmentsPage />} />
                <Route path="/enrollments/new" element={<NewEnrollmentPage />} />
                <Route path="/enrollments/:id/edit" element={<NewEnrollmentPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Attendance" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/attendance-monthly" element={<AttendancePage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Sessions" allowedRoles={['Owner', 'Admin', 'Coach', 'Sales Person', 'Manager']} />}>
                <Route path="/sessions" element={<SessionsPage />} />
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

              <Route element={<ProtectedRoute requiredPermission="Students" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach', 'Manager']} />}>
                <Route path="/students" element={<StudentsPage />} />
                <Route path="/coach/students" element={<StudentsPage />} />
                <Route path="/coach" element={<Navigate to="/dashboard" replace />} />
                <Route path="/coach/dashboard" element={<Navigate to="/dashboard" replace />} />
                <Route path="/coach/levels" element={<Navigate to="/levels" replace />} />
                <Route path="/coach/sessions" element={<Navigate to="/sessions" replace />} />
                <Route path="/coach/calendar" element={<Navigate to="/attendance-monthly" replace />} />
                <Route path="/coach/enrollments" element={<Navigate to="/enrollments" replace />} />
                <Route path="/coach/reports" element={<Navigate to="/reports" replace />} />
                <Route path="/coach/faq" element={<Navigate to="/settings" replace />} />
                <Route path="/students/at-risk" element={<AtRiskStudentsPage />} />
                <Route path="/students/add" element={<AddStudentPage />} />
                <Route path="/students/import" element={<ImportStudentsPage />} />
                <Route path="/students/:id" element={<StudentProfile />} />
                <Route path="/students/:id/edit" element={<EditStudentPage />} />
                <Route path="/students/:id/assign" element={<QuickAssignPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Syllabus" allowedRoles={['Owner', 'Admin', 'Sales Person', 'Coach']} />}>
                <Route path="/syllabus" element={<SyllabusPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Homework" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/assignments" element={<AssignmentsPage />} />
                <Route path="/assignments/add" element={<NewHomeworkPage />} />
                <Route path="/assignments/:id/edit" element={<NewHomeworkPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Extra Sessions" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/extra-sessions" element={<ExtraSessionsPage />} />
              </Route>



              <Route element={<ProtectedRoute requiredPermission="Leads" allowedRoles={['Owner', 'Admin', 'Sales Person']} />}>
                <Route path="/leads" element={<LeadsPage />} />
                <Route path="/leads/add" element={<NewLeadPage />} />
                <Route path="/leads/:id/edit" element={<NewLeadPage />} />
                <Route path="/leads/import" element={<ImportLeadsPage />} />
                <Route path="/leads/scrape" element={<ScrapeLeadsPage />} />
                <Route path="/leads/:id/profile" element={<LeadProfilePage />} />
                <Route path="/leads/:id/call-log" element={<CallLogPage />} />
              </Route>
              
              <Route element={<ProtectedRoute requiredPermission="Demo Management" allowedRoles={['Owner', 'Admin', 'Sales Person']} />}>
                <Route path="/demos" element={<DemosPage />} />
                <Route path="/demos/add" element={<NewDemoPage />} />
                <Route path="/demos/:id/edit" element={<NewDemoPage />} />
              </Route>

              <Route element={<ProtectedRoute requiredPermission="Availability" allowedRoles={['Owner', 'Admin', 'Coach']} />}>
                <Route path="/availability" element={<CoachAvailabilityPage />} />
                <Route path="/availability/:coachId" element={<CoachAvailabilityPage />} />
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
          
          <Route path="*" element={<NotFoundRedirect />} />
        </Routes>
      </Suspense>
    </AppProviders>
  );
};

export default App;
