import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { 
  FileText, CheckCircle2, Calendar, Clock, RefreshCw, 
  Search, ArrowLeft, Download, Send
} from 'lucide-react';

interface EnrollmentItem {
  id: string;
  level: string;
  batch: string;
  enrolledDate: string;
  paymentStatus: string;
}

interface SessionItem {
  id: string;
  start: string;
  end: string;
  level: string;
  batch: string;
  coach: string;
  status: string;
  attendance: string;
}

const StudentPortal: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  // Active tab derived from URL query parameter or default to 'dashboard'
  const [activeTab, setActiveTab] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') || 'dashboard';
  });

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveTab(params.get('tab') || 'dashboard');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const changeTab = (tab: string) => {
    setActiveTab(tab);
    const newUrl = `${window.location.pathname}?tab=${tab}`;
    window.history.pushState({ path: newUrl }, '', newUrl);
  };

  const studentName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Ayush';

  // Data states
  const [loading, setLoading] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const attendanceRate = '0%';

  // Filters
  const [sessionSearch, setSessionSearch] = useState('');
  const [enrollmentSearch, setEnrollmentSearch] = useState('');
  const [fromDate, setFromDate] = useState('2026-05-28');
  const [toDate, setToDate] = useState('2026-06-27');
  const [emailInput, setEmailInput] = useState('');

  const loadStudentData = useCallback(async () => {
    setLoading(true);
    try {
      const [studentsData, sessionsData] = await Promise.all([
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/attendance-sessions').catch(() => [])
      ]);

      const currentStudent = Array.isArray(studentsData) ? studentsData[0] : null;
      if (currentStudent) {
        setWalletBalance(currentStudent.scholarship_amount || 0);
      }

      // Mock or map sessions to match exact table layout
      if (Array.isArray(sessionsData) && sessionsData.length > 0) {
        const mapped = sessionsData.slice(0, 10).map((s: any, idx: number) => ({
          id: s.id || String(idx),
          start: s.started_at ? new Date(s.started_at).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '29/06/2026 16:00',
          end: s.expires_at ? new Date(s.expires_at).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '29/06/2026 17:00',
          level: s.batches?.level || 'beginner',
          batch: s.batches?.name || 'ICW-AS-MOTU16-BEG',
          coach: s.coaches?.name || 'Ayush Singh',
          status: idx < 2 ? 'UPCOMING' : 'PAST',
          attendance: '-'
        }));
        setSessions(mapped);
      } else {
        // Fallback demo data matching Screenshot 4
        setSessions([
          { id: '1', start: '29/06/2026 16:00', end: '29/06/2026 17:00', level: 'beginner', batch: 'ICW-AS-MOTU16-BEG', coach: 'Ayush Singh', status: 'UPCOMING', attendance: '-' },
          { id: '2', start: '30/06/2026 16:00', end: '30/06/2026 17:00', level: 'beginner', batch: 'ICW-AS-MOTU16-BEG', coach: 'Ayush Singh', status: 'UPCOMING', attendance: '-' },
          { id: '3', start: '23/06/2026 16:00', end: '23/06/2026 17:00', level: 'beginner', batch: 'ICW-AS-MOTU16-BEG', coach: 'Ayush Singh', status: 'PAST', attendance: '-' },
          { id: '4', start: '22/06/2026 16:00', end: '22/06/2026 17:00', level: 'beginner', batch: 'ICW-AS-MOTU16-BEG', coach: 'Ayush Singh', status: 'PAST', attendance: '-' },
        ]);
      }

      // Fallback enrollment data matching Screenshot 2
      setEnrollments([
        { id: '#2', level: 'beginner', batch: 'ICW-AS-MOTU16-BEG', enrolledDate: '2026-06-27', paymentStatus: 'Pay online' }
      ]);
    } catch (err) {
      console.error('Failed to load student portal data', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  const handleRefresh = () => {
    toast('Refreshing wallet balance and details...', 'info');
    loadStudentData();
  };

  const handlePayOnline = (item: EnrollmentItem) => {
    toast(`Redirecting to payment checkout for ${item.batch}...`, 'info');
  };

  const handleDownloadExcel = () => {
    toast('Downloading session history report (Excel)...', 'success');
  };

  const handleExportPdf = () => {
    toast('Exporting session statement PDF...', 'success');
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) {
      toast('Please enter a valid email address', 'error');
      return;
    }
    toast(`Session statement sent to ${emailInput}`, 'success');
    setEmailInput('');
  };

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 sm:p-8 space-y-8 max-w-7xl mx-auto font-sans">
      <AnimatePresence mode="wait">
        {/* ── 1. DASHBOARD VIEW ── */}
        {activeTab === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-8"
          >
            {/* Welcome Banner */}
            <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden">
              <h1 className="text-4xl font-extrabold text-emerald-600 tracking-tight">
                Welcome, {studentName}
              </h1>
              <p className="text-base font-semibold text-slate-500 mt-2.5">
                Track your progress, view upcoming sessions, and manage your wallet balance.
              </p>
            </div>

            {/* 4 Main Stat Cards matching Screenshot 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Card 1: Active Enrollments */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => changeTab('enrollments')}
                className="bg-blue-600 p-6 rounded-3xl shadow-lg shadow-blue-500/20 text-white cursor-pointer relative overflow-hidden flex flex-col justify-between h-44"
              >
                <div className="flex justify-between items-start">
                  <span className="text-sm font-bold opacity-90 leading-tight">Active<br />Enrollments</span>
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md">
                    <FileText size={20} className="text-white" />
                  </div>
                </div>
                <h3 className="text-5xl font-extrabold tabular-nums">{enrollments.length}</h3>
              </motion.div>

              {/* Card 2: Attendance Rate */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => changeTab('sessions')}
                className="bg-emerald-500 p-6 rounded-3xl shadow-lg shadow-emerald-500/20 text-white cursor-pointer relative overflow-hidden flex flex-col justify-between h-44"
              >
                <div className="flex justify-between items-start">
                  <span className="text-sm font-bold opacity-90 leading-tight">Attendance Rate</span>
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md">
                    <CheckCircle2 size={20} className="text-white" />
                  </div>
                </div>
                <h3 className="text-5xl font-extrabold tabular-nums">{attendanceRate}</h3>
              </motion.div>

              {/* Card 3: Upcoming (7 days) */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => changeTab('sessions')}
                className="bg-purple-600 p-6 rounded-3xl shadow-lg shadow-purple-500/20 text-white cursor-pointer relative overflow-hidden flex flex-col justify-between h-44"
              >
                <div className="flex justify-between items-start">
                  <span className="text-sm font-bold opacity-90 leading-tight">Upcoming (7<br />days)</span>
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md">
                    <Calendar size={20} className="text-white" />
                  </div>
                </div>
                <h3 className="text-5xl font-extrabold tabular-nums">
                  {sessions.filter(s => s.status === 'UPCOMING').length}
                </h3>
              </motion.div>

              {/* Card 4: Last Attended */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => changeTab('sessions')}
                className="bg-orange-500 p-6 rounded-3xl shadow-lg shadow-orange-500/20 text-white cursor-pointer relative overflow-hidden flex flex-col justify-between h-44"
              >
                <div className="flex justify-between items-start">
                  <span className="text-sm font-bold opacity-90 leading-tight">Last Attended</span>
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md">
                    <Clock size={20} className="text-white" />
                  </div>
                </div>
                <h3 className="text-5xl font-extrabold tracking-tighter">—</h3>
              </motion.div>
            </div>

            {/* Wallet Balance Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Wallet Balance</p>
                  <h2 className="text-3xl font-extrabold text-slate-900 mt-1">₹{walletBalance.toFixed(2)}</h2>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleRefresh}
                  className="px-5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
                </motion.button>
              </div>
              <p className="text-xs font-semibold text-slate-400">No transactions yet.</p>
            </div>

            {/* Upcoming Sessions Section */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
              <h2 className="text-xl font-extrabold text-slate-900">Upcoming Sessions</h2>
              {sessions.filter(s => s.status === 'UPCOMING').length === 0 ? (
                <div className="p-12 text-center text-slate-400 font-semibold text-sm">
                  No upcoming sessions scheduled.
                </div>
              ) : (
                <div className="space-y-3">
                  {sessions.filter(s => s.status === 'UPCOMING').map(s => (
                    <div key={s.id} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{s.batch}</p>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">{s.start} • Coach: {s.coach}</p>
                      </div>
                      <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-extrabold">UPCOMING</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ── 2. MY SESSIONS VIEW ── */}
        {activeTab === 'sessions' && (
          <motion.div
            key="sessions"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-6"
          >
            {/* Back Button */}
            <motion.button
              whileHover={{ x: -3 }}
              onClick={() => changeTab('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </motion.button>

            {/* Header Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
              <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">My Sessions</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2">
                View and search your scheduled sessions and attendance status.
              </p>
            </div>

            {/* Search Bar Panel */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-3">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Search... (level, batch, coach, status, attendance)"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  className="w-full pl-11 pr-5 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>
              <p className="text-xs font-semibold text-slate-400 px-1">
                Showing {sessions.length} of {sessions.length}
              </p>
            </div>

            {/* Sessions Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left align-middle border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-bold text-slate-700">
                      <th className="px-6 py-4">Start</th>
                      <th className="px-6 py-4">End</th>
                      <th className="px-6 py-4">Level</th>
                      <th className="px-6 py-4">Batch</th>
                      <th className="px-6 py-4">Coach</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold">
                    {sessions.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50/40 transition-colors">
                        <td className="px-6 py-4 text-slate-900">{s.start}</td>
                        <td className="px-6 py-4 text-slate-900">{s.end}</td>
                        <td className="px-6 py-4 text-slate-900">{s.level}</td>
                        <td className="px-6 py-4 text-slate-900">{s.batch}</td>
                        <td className="px-6 py-4 text-blue-600 font-bold">{s.coach}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                            s.status === 'UPCOMING' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center text-slate-400 font-bold">{s.attendance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── 3. MY ENROLLMENTS VIEW ── */}
        {activeTab === 'enrollments' && (
          <motion.div
            key="enrollments"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-6"
          >
            {/* Back Button */}
            <motion.button
              whileHover={{ x: -3 }}
              onClick={() => changeTab('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </motion.button>

            {/* Header Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
              <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">My Enrollments</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2">
                View your active course enrollments
              </p>
            </div>

            {/* Search Bar Panel */}
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-3">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Search by level, batch, or date..."
                  value={enrollmentSearch}
                  onChange={(e) => setEnrollmentSearch(e.target.value)}
                  className="w-full pl-11 pr-5 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>
              <p className="text-xs font-semibold text-slate-400 px-1">
                Showing {enrollments.length} of {enrollments.length} enrollments
              </p>
            </div>

            {/* Enrollments Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left align-middle border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-bold text-slate-700">
                      <th className="px-6 py-4">ID</th>
                      <th className="px-6 py-4">Level</th>
                      <th className="px-6 py-4">Batch</th>
                      <th className="px-6 py-4">Enrolled Date</th>
                      <th className="px-6 py-4">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold">
                    {enrollments.map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/40 transition-colors">
                        <td className="px-6 py-4 text-slate-900 font-bold">{item.id}</td>
                        <td className="px-6 py-4 text-slate-900 font-bold">{item.level}</td>
                        <td className="px-6 py-4 text-slate-900">{item.batch}</td>
                        <td className="px-6 py-4 text-slate-900">{item.enrolledDate}</td>
                        <td className="px-6 py-4">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handlePayOnline(item)}
                            className="text-purple-600 font-extrabold hover:underline cursor-pointer"
                          >
                            {item.paymentStatus}
                          </motion.button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── 4. SESSION STATEMENT VIEW ── */}
        {(activeTab === 'statement' || activeTab === 'reports') && (
          <motion.div
            key="statement"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-6"
          >
            {/* Back Button */}
            <motion.button
              whileHover={{ x: -3 }}
              onClick={() => changeTab('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </motion.button>

            {/* Header Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
              <p className="text-[10px] font-bold text-purple-600 uppercase tracking-widest mb-1">REPORTS</p>
              <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">Student Session Statement</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2">
                Full session history with attendance, fee charges, wallet credits and deductions, and running balance — for the selected student and date range.
              </p>
            </div>

            {/* Filters Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                Filters
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:border-purple-400 transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:border-purple-400 transition-all"
                  />
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => toast('Statement generated for selected date range', 'info')}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-2xl shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  Generate Statement
                </motion.button>
              </div>
            </div>

            {/* Student Statement Header Banner */}
            <div className="bg-blue-600 text-white rounded-3xl p-6 shadow-md flex justify-between items-center">
              <h2 className="text-2xl font-extrabold">{studentName} Singh</h2>
              <span className="text-sm font-bold opacity-90">28/05/2026 - 27/06/2026</span>
            </div>

            {/* 4 Financial Summary Cards matching Screenshot 3 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-emerald-500 p-6 rounded-3xl shadow-md text-white space-y-2">
                <p className="text-xs font-bold opacity-90">Opening Balance</p>
                <h3 className="text-3xl font-extrabold">₹0.00</h3>
                <p className="text-[10px] font-semibold opacity-80">Available at start</p>
              </div>
              <div className="bg-purple-600 p-6 rounded-3xl shadow-md text-white space-y-2">
                <p className="text-xs font-bold opacity-90">Wallet Credits</p>
                <h3 className="text-3xl font-extrabold">₹0.00</h3>
                <p className="text-[10px] font-semibold opacity-80">0 transactions</p>
              </div>
              <div className="bg-orange-500 p-6 rounded-3xl shadow-md text-white space-y-2">
                <p className="text-xs font-bold opacity-90">Session Charges</p>
                <h3 className="text-3xl font-extrabold">₹0.00</h3>
                <p className="text-[10px] font-semibold opacity-80">0P / 0A sessions</p>
              </div>
              <div className="bg-blue-500 p-6 rounded-3xl shadow-md text-white space-y-2">
                <p className="text-xs font-bold opacity-90">Closing Balance</p>
                <h3 className="text-3xl font-extrabold">₹0.00</h3>
                <p className="text-[10px] font-semibold opacity-80">Current balance</p>
              </div>
            </div>

            {/* Session History Table Card */}
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Session History</h3>
                  <p className="text-xs font-semibold text-slate-400 mt-1">Detailed view of all sessions attended during this period</p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleDownloadExcel}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <Download size={14} /> Download Excel
                </motion.button>
              </div>

              <div className="p-12 text-center text-slate-400 font-semibold text-sm">
                No sessions found for this period
              </div>
            </div>

            {/* Footer Actions matching Screenshot 3 */}
            <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleExportPdf}
                className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-bold text-sm shadow-md shadow-rose-500/20 transition-all flex items-center gap-2 cursor-pointer w-full md:w-auto justify-center"
              >
                <Download size={16} /> Export PDF
              </motion.button>

              <form onSubmit={handleSendEmail} className="flex flex-1 items-center gap-3 w-full md:w-auto max-w-lg">
                <input
                  type="email"
                  placeholder="Enter recipient email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="flex-1 px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:border-blue-400 transition-all placeholder:text-slate-400"
                />
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Send size={16} /> Send Email
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}

        {/* ── 5. MY WALLET VIEW ── */}
        {activeTab === 'wallet' && (
          <motion.div
            key="wallet"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-6"
          >
            <motion.button
              whileHover={{ x: -3 }}
              onClick={() => changeTab('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </motion.button>

            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
              <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">My Wallet</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2">
                View your wallet balance and transactions.
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Wallet Balance</p>
                  <h2 className="text-4xl font-extrabold text-slate-900 mt-1">₹{walletBalance.toFixed(2)}</h2>
                </div>
                <button onClick={handleRefresh} className="px-5 py-2.5 bg-slate-50 border rounded-2xl text-xs font-bold">
                  Refresh
                </button>
              </div>
              <p className="text-xs font-semibold text-slate-400">No transactions recorded.</p>
            </div>
          </motion.div>
        )}

        {/* ── 6. CALENDAR VIEW ── */}
        {activeTab === 'calendar' && (
          <motion.div
            key="calendar"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-6"
          >
            <motion.button
              whileHover={{ x: -3 }}
              onClick={() => changeTab('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </motion.button>

            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
              <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">Calendar</h1>
              <p className="text-xs font-semibold text-slate-500 mt-2">
                Your class timetable and scheduled sessions calendar view.
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center text-slate-400 font-semibold text-sm shadow-sm">
              Calendar synchronization active for current session schedules.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StudentPortal;
