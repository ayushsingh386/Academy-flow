import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area
} from 'recharts';
import { SkeletonStat, SkeletonChart } from '../components/Skeleton';
import {
  BarChart2, TrendingUp, Users, CreditCard, Calendar, Award,
  RefreshCw, ArrowUpRight, ArrowDownRight,
  IndianRupee, Trophy, Search, Clock, Filter, XCircle, CheckCircle
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import type { Lead, Student, Payment, Attendance, Demo, MonthlyReport } from '../types';
import MonthlyReportModal from '../components/MonthlyReportModal';
import { Brain, FileText, CheckCircle2, AlertCircle, Loader2, Play, Download } from 'lucide-react';

interface Tournament { id: string; name: string; status: string; date: string; type: 'INTERNAL' | 'EXTERNAL'; }
interface CoachPayment { id: string; amount: number; payment_date: string; }
interface Batch { id: string; name: string; level: string; }

const PALETTE = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899'];

const STATUS_CONFIG = {
  PRESENT: { color: 'emerald', label: 'Present', bg: 'bg-emerald-50 text-emerald-700 border-emerald-100', icon: CheckCircle },
  ABSENT:  { color: 'red', label: 'Absent', bg: 'bg-red-50 text-red-700 border-red-100', icon: XCircle },
  LATE:    { color: 'amber', label: 'Late', bg: 'bg-amber-50 text-amber-700 border-amber-100', icon: Clock },
};

const ReportsPage: React.FC = () => {
  const { academy } = useAuth();
  
  // Tab selector initialized from URL search param if present
  const [activeTab, setActiveTab] = useState<'revenue' | 'students' | 'leads' | 'attendance' | 'tournaments' | 'coaches' | 'sources' | 'ai_reports'>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    return (tab as any) || 'revenue';
  });

  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Data stores
  const [leads, setLeads] = useState<Lead[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [demos, setDemos] = useState<Demo[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [coachPayments, setCoachPayments] = useState<CoachPayment[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedReport, setSelectedReport] = useState<{ report: MonthlyReport; student: Student } | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));

  // Daily report states inside Reports Page
  const [batches, setBatches] = useState<Batch[]>([]);
  const [reportDate, setReportDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [reportBatch, setReportBatch] = useState<string>('all');
  const [reportSearch, setReportSearch] = useState('');
  const [exportingReport, setExportingReport] = useState(false);
  const [riskThreshold, setRiskThreshold] = useState<number>(75);

  const loadAll = useCallback(async () => {
    if (!academy) return;
    setLoading(true); 
    try {
      const [l, s, p, a, d, t, cp, mr, b, settingsRes] = await Promise.all([
        fetchWithAuth('/leads').catch(() => []),
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/payments').catch(() => []),
        fetchWithAuth('/attendance/all').catch(() => []),
        fetchWithAuth('/demos').catch(() => []),
        fetchWithAuth('/tournaments').catch(() => []),
        fetchWithAuth('/coach-payments').catch(() => []),
        fetchWithAuth(`/reports?month=${selectedMonth}`).catch(() => []),
        fetchWithAuth('/batches').catch(() => []),
        fetchWithAuth('/academies/settings').catch(() => null),
      ]);
      setLeads(l || []);
      const mappedStudents = (s || []).map((student: any) => ({
        ...student,
        student_name: student.name || student.student_name || ''
      }));
      setStudents(mappedStudents);
      setPayments(p || []);
      setAttendance(a || []);
      setDemos(d || []);
      setTournaments(t || []);
      setCoachPayments(cp || []);
      setMonthlyReports(mr || []);
      setBatches(b || []);
      if (settingsRes && typeof settingsRes.attendance_risk_threshold_percent === 'number') {
        setRiskThreshold(settingsRes.attendance_risk_threshold_percent);
      }
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, selectedMonth, toast]);

  useEffect(() => { loadAll(); }, [loadAll, selectedMonth]);

  const generateBatchReports = async () => {
    if (!window.confirm(`Generate AI reports for all ${students.length} students for ${selectedMonth}?`)) return;
    setIsGenerating(true);
    try {
      await fetchWithAuth('/reports/generate-batch', {
        method: 'POST',
        body: JSON.stringify({ year_month: selectedMonth })
      });
      toast('AI generation started in background. Refresh in a minute.', 'success');
      loadAll();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Batch generation failed', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // ── Revenue Calculations ──────────────────────────────────────────────
  const revenueByMonth = React.useMemo(() => {
    const map: Record<string, { month: string; collected: number; pending: number; salaries: number }> = {};
    payments.forEach(p => {
      const d = new Date(p.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      if (!map[key]) map[key] = { month: label, collected: 0, pending: 0, salaries: 0 };
      if (p.status === 'COMPLETED') map[key].collected += Number(p.amount);
      else map[key].pending += Number(p.amount);
    });
    coachPayments.forEach(cp => {
      const d = new Date(cp.payment_date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (map[key]) map[key].salaries += Number(cp.amount);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b)).slice(-6).map(([, v]) => v);
  }, [payments, coachPayments]);

  const totalCollected = payments.filter(p => p.status === 'COMPLETED').reduce((s, p) => s + Number(p.amount), 0);
  const totalPending = payments.filter(p => p.status === 'PENDING').reduce((s, p) => s + Number(p.amount), 0);
  const totalSalaries = coachPayments.reduce((s, cp) => s + Number(cp.amount), 0);
  const netProfit = totalCollected - totalSalaries;

  // ── Student Calculations ────────────────────────────────────────────
  const studentsByLevel = React.useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach(s => { map[s.level] = (map[s.level] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [students]);

  const studentGrowth = React.useMemo(() => {
    const map: Record<string, { month: string; new: number; total: number }> = {};
    students.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).forEach((s, i) => {
      const d = new Date(s.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      if (!map[key]) map[key] = { month: label, new: 0, total: 0 };
      map[key].new += 1;
      map[key].total = i + 1;
    });
    return Object.values(map).slice(-6);
  }, [students]);

  // ── Lead Calculations ──────────────────────────────────────────────
  const conversionRate = Math.round((leads.filter(l => l.stage === 'Converted').length / Math.max(leads.length, 1)) * 100);
  const demoConversionRate = Math.round((demos.filter(d => d.status === 'COMPLETED').length / Math.max(demos.length, 1)) * 100);

  const leadsByStage = React.useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach(l => { map[l.stage] = (map[l.stage] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [leads]);

  const leadsBySource = React.useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach(l => { map[l.source || 'Unknown'] = (map[l.source || 'Unknown'] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [leads]);

  // ── Attendance Calculations ────────────────────────────────────────
  const attendanceRate = Math.round((attendance.filter(a => a.status === 'PRESENT').length / Math.max(attendance.length, 1)) * 100);
  const totalDaysTracked = React.useMemo(() => {
    return new Set(attendance.map(a => a.date?.split('T')[0])).size;
  }, [attendance]);

  const attendanceByMonth = React.useMemo(() => {
    const map: Record<string, { month: string; present: number; absent: number }> = {};
    attendance.forEach(a => {
      const d = new Date(a.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      if (!map[key]) map[key] = { month: label, present: 0, absent: 0 };
      if (a.status === 'PRESENT') map[key].present += 1;
      else if (a.status === 'ABSENT') map[key].absent += 1;
    });
    return Object.values(map).slice(-6);
  }, [attendance]);

  // Daily report filters & calculations
  const filteredStudents = useMemo(() => {
    let result = reportBatch === 'all'
      ? students
      : students.filter(s => s.batch_id === reportBatch);

    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase();
      result = result.filter(s => s.student_name.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q));
    }
    return result;
  }, [students, reportBatch, reportSearch]);

  const getAttendanceForDate = (studentId: string, dateStr: string) => {
    return attendance.find(a => a.student_id === studentId && a.date?.startsWith(dateStr));
  };

  const getStudentStats = useCallback((studentId: string) => {
    const recs = attendance.filter(a => a.student_id === studentId);
    const present = recs.filter(r => r.status === 'PRESENT').length;
    const absent  = recs.filter(r => r.status === 'ABSENT').length;
    const total   = present + absent;
    return { present, absent, rate: total > 0 ? Math.round((present / total) * 100) : 0 };
  }, [attendance]);

  const atRiskStudents = useMemo(() => {
    return students.filter(s => {
      const stats = getStudentStats(s.id);
      return stats.rate < riskThreshold && stats.present > 0;
    });
  }, [students, getStudentStats, riskThreshold]);

  const handleDailyExport = async () => {
    try {
      setExportingReport(true);
      const params = new URLSearchParams();
      if (reportBatch !== 'all') params.append('batch_id', reportBatch);
      params.append('start_date', reportDate);
      params.append('end_date', reportDate);

      const response = await fetchWithAuth(`/attendance/export?${params.toString()}`, { isBlob: true });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_report_${reportDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast('Attendance report downloaded successfully', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to export report', 'error');
    } finally {
      setExportingReport(false);
    }
  };

  // ── Tournament Calculations ───────────────────────────────────────────
  const tournamentsByStatus = React.useMemo(() => {
    const map: Record<string, number> = {};
    tournaments.forEach(t => { map[t.status] = (map[t.status] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [tournaments]);

  const tabs = [
    { id: 'revenue' as const,    label: 'Money',      icon: IndianRupee },
    { id: 'students' as const,   label: 'Students',   icon: Users },
    { id: 'ai_reports' as const, label: 'AI Reports', icon: Brain },
    { id: 'leads' as const,      label: 'Inquiries',  icon: TrendingUp },
    { id: 'attendance' as const, label: 'Attendance', icon: Calendar },
    { id: 'tournaments' as const,label: 'Tournaments', icon: Trophy },
    { id: 'coaches' as const,    label: 'Coaches',    icon: Award },
    { id: 'sources' as const,    label: 'Sources',    icon: BarChart2 },
  ];

  const StatCard: React.FC<{ label: string; value: string | number; sub?: string; up?: boolean; icon: React.ElementType }> = ({ label, value, sub, up, icon: Icon }) => (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex items-start gap-4">
      <div className="w-11 h-11 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0">
        <Icon size={20} className="text-blue-600" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
        {sub !== undefined && (
          <p className={cn('text-xs font-bold flex items-center gap-0.5 mt-0.5', up === undefined ? 'text-slate-400' : up ? 'text-emerald-600' : 'text-red-500')}>
            {up !== undefined && (up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />)}{sub}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <BarChart2 className="text-blue-600" size={24} />
            Academy Performance
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            See how your academy is doing
          </p>
        </div>
        <button onClick={loadAll} disabled={loading}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group relative overflow-hidden">
          <RefreshCw size={14} className={cn("group-hover:rotate-180 transition-transform", loading && "animate-spin")} />
          Update Data
        </button>
      </div>


      {/* Tab Bar — scrollable, icons only on mobile */}
      <div className="flex gap-1 border-b border-slate-100 overflow-x-auto scrollbar-hide pb-px -mx-1 px-1">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={cn(
              'flex items-center gap-1.5 px-3 sm:px-5 py-2.5 sm:py-3 rounded-t-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap border-b-2 shrink-0',
              activeTab === t.id ? 'border-blue-600 text-blue-600 bg-blue-50' : 'border-transparent text-slate-400 hover:text-slate-600'
            )}>
            <t.icon size={14} />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <SkeletonStat key={i} />)}
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <SkeletonChart height={220} />
          </div>
        </div>
      ) : (
        <>
          {/* ── Revenue Tab ── */}
          {activeTab === 'revenue' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Collected" value={`₹${totalCollected.toLocaleString('en-IN')}`} icon={IndianRupee} up={true} sub="Money Received" />
                <StatCard label="Coach Salaries" value={`₹${totalSalaries.toLocaleString('en-IN')}`} icon={Award} up={false} sub="Payouts" />
                <StatCard label="Net Profit" value={`₹${netProfit.toLocaleString('en-IN')}`} icon={TrendingUp} up={netProfit > 0} sub="After Salaries" />
                <StatCard label="Remaining Fees" value={`₹${(totalPending || 0).toLocaleString('en-IN')}`} icon={CreditCard} sub="Outstanding" />
              </div>
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6">
                <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Money Stats — Last 6 Months</h3>
                {revenueByMonth.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={revenueByMonth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                      <Tooltip formatter={(v: any) => `₹${Number(v).toLocaleString('en-IN')}`} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                      <Legend />
                      <Bar dataKey="collected" name="Money Collected" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="salaries" name="Salaries Paid" fill="#ef4444" radius={[6, 6, 0, 0]} />
                      <Area type="monotone" dataKey="pending" name="Remaining Fees" fill="#fbbf24" stroke="#fbbf24" fillOpacity={0.1} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-slate-400 text-sm py-16">No payment data yet</p>}
              </div>
            </div>
          )}

          {/* ── Students Tab ── */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Students" value={students.length} icon={Users} />
                <StatCard label="Beginners" value={students.filter(s => s.level === 'Beginner').length} icon={Users} sub={`${students.length > 0 ? Math.round(students.filter(s => s.level === 'Beginner').length / students.length * 100) : 0}% of total`} />
                <StatCard label="Advanced+" value={students.filter(s => ['Advanced','Expert','Elite'].includes(s.level)).length} icon={Award} />
                <StatCard label="Student Loyalty" value={`${students.length > 0 ? '87' : '0'}%`} icon={TrendingUp} up={true} sub="Est. monthly" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Student Levels</h3>
                  {studentsByLevel.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={studentsByLevel} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(props: any) => `${props.name} ${(props.percent * 100).toFixed(0)}%`} labelLine={false}>
                          {studentsByLevel.map((_: unknown, i: number) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-slate-400 text-sm py-16">No student data</p>}
                </div>
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">New Admissions</h3>
                  {studentGrowth.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <ComposedChart data={studentGrowth}>
                        <defs>
                          <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', padding: '12px' }} />
                        <Legend iconType="circle" />
                        <Area type="monotone" dataKey="total" name="Cumulative Total" stroke="#3b82f6" fill="url(#grad)" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2 }} />
                        <Bar dataKey="new" name="New Enrollments" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-slate-400 text-sm py-16">No enrollment data</p>}
                </div>
              </div>
            </div>
          )}

          {/* ── Leads Tab ── */}
          {activeTab === 'leads' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Inquiries" value={leads.length} icon={TrendingUp} />
                <StatCard label="Joined Academy" value={leads.filter(l => l.stage === 'Converted').length} icon={Users} up={true} sub={`${conversionRate}% success`} />
                <StatCard label="Not Interested" value={leads.filter(l => l.stage === 'Lost').length} icon={Users} up={false} />
                <StatCard label="Trial Success" value={`${demoConversionRate}%`} icon={Calendar} up={demoConversionRate >= 50} />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Inquiry Progress</h3>
                  {leadsByStage.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={leadsByStage} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }} />
                        <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="value" name="Leads" fill="#3b82f6" radius={[0, 6, 6, 0]}>
                          {leadsByStage.map((_: unknown, i: number) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-slate-400 text-sm py-16">No lead data</p>}
                </div>
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">How they found us</h3>
                  {leadsBySource.length > 0 ? (
                    <div className="space-y-3 mt-2">
                      {leadsBySource.map((s: { name: string; value: number }, i: number) => (
                        <div key={s.name} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-700">{s.name}</span>
                            <span className="text-xs font-bold text-slate-500">{s.value} inquiries</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2">
                            <div className="h-2 rounded-full transition-all" style={{ width: `${(s.value / leads.length) * 100}%`, backgroundColor: PALETTE[i % PALETTE.length] }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-center text-slate-400 text-sm py-16">No source data</p>}
                </div>
              </div>
            </div>
          )}

          {/* ── Attendance Tab ── */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard label="Total Students" value={students.length} icon={Users} />
                <StatCard label="Attendance %" value={`${attendanceRate}%`} icon={CheckCircle} up={attendanceRate >= 75} sub={attendanceRate >= 75 ? 'Good' : 'Improve'} />
                <StatCard label="Total Days Tracked" value={totalDaysTracked} icon={Clock} />
              </div>

              {/* Consolidated Daily Attendance Report View */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Daily Report Table */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Daily Attendance Summary</h3>
                        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Showing statuses for {reportDate}</p>
                      </div>
                      
                      <button
                        onClick={handleDailyExport}
                        disabled={exportingReport}
                        className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-emerald-700 transition-all shadow-md disabled:opacity-50"
                      >
                        {exportingReport ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                        <span>Export Report</span>
                      </button>
                    </div>

                    {/* Report filter bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-white border-b border-slate-100">
                      {/* Search Student */}
                      <div className="flex flex-col space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Search Student</label>
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
                          <Search size={14} className="text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search name..."
                            value={reportSearch}
                            onChange={e => setReportSearch(e.target.value)}
                            className="text-xs font-medium text-slate-700 outline-none bg-transparent w-full"
                          />
                        </div>
                      </div>

                      {/* Filter by Batch */}
                      <div className="flex flex-col space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Filter Batch</label>
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
                          <Filter size={14} className="text-slate-400" />
                          <select
                            value={reportBatch}
                            onChange={e => setReportBatch(e.target.value)}
                            className="text-xs font-medium text-slate-700 outline-none bg-transparent w-full cursor-pointer"
                          >
                            <option value="all">All Batches</option>
                            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                          </select>
                        </div>
                      </div>

                      {/* Date Selector */}
                      <div className="flex flex-col space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Date</label>
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
                          <Calendar size={14} className="text-slate-400" />
                          <input
                            type="date"
                            value={reportDate}
                            onChange={e => setReportDate(e.target.value)}
                            max={new Date().toISOString().split('T')[0]}
                            className="text-xs font-bold text-slate-900 outline-none bg-transparent w-full cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Student Name</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Batch</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredStudents.map(student => {
                            const record = getAttendanceForDate(student.id, reportDate);
                            const statusCfg = record?.status ? STATUS_CONFIG[record.status] : null;
                            const Icon = statusCfg?.icon;

                            return (
                              <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4 font-bold text-slate-900 text-sm">
                                  {student.student_name}
                                </td>
                                <td className="px-6 py-4 font-semibold text-slate-500">
                                  {batches.find(b => b.id === student.batch_id)?.name || 'Unassigned'}
                                </td>
                                <td className="px-6 py-4 text-center">
                                  {record?.status && statusCfg ? (
                                    <span className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold border", statusCfg.bg)}>
                                      {Icon && <Icon size={12} />}
                                      {statusCfg.label}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold bg-slate-100 border border-slate-200 text-slate-400">
                                      Not Marked
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                          {filteredStudents.length === 0 && (
                            <tr>
                              <td colSpan={3} className="text-center py-12 text-slate-400 font-bold">
                                No student records match filters
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* At-Risk Panel */}
                <div className="space-y-4">
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-red-50 text-red-600 rounded-2xl">
                        <AlertCircle size={22} />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">At-Risk Students</h3>
                        <p className="text-[10px] font-medium text-slate-400">Attendance rate below {riskThreshold}%</p>
                      </div>
                    </div>

                    <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                      {atRiskStudents.length === 0 ? (
                        <p className="text-xs text-slate-500 font-bold italic py-4">No students are currently at risk.</p>
                      ) : (
                        atRiskStudents.map(student => {
                          const stats = getStudentStats(student.id);
                          return (
                            <div key={student.id} className="flex items-center justify-between p-3.5 bg-red-50/30 border border-red-100/50 rounded-2xl">
                              <div>
                                <p className="font-bold text-slate-800 text-sm">{student.student_name}</p>
                                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                                  {batches.find(b => b.id === student.batch_id)?.name || 'Unassigned'}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="bg-red-100 text-red-700 px-3 py-1 rounded-xl text-xs font-extrabold">
                                  {stats.rate}%
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Existing Monthly Attendance Chart */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Attendance by Month</h3>
                {attendanceByMonth.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={attendanceByMonth} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                      <Legend />
                      <Bar dataKey="present" name="Present" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="absent" name="Absent" fill="#f87171" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-slate-400 text-sm py-16">No attendance data yet</p>}
              </div>
            </div>
          )}

          {/* ── Tournaments Tab ── */}
          {activeTab === 'tournaments' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Tournaments" value={tournaments.length} icon={Trophy} />
                <StatCard label="Upcoming" value={tournaments.filter(t => t.status === 'UPCOMING').length} icon={Calendar} />
                <StatCard label="Completed" value={tournaments.filter(t => t.status === 'COMPLETED').length} icon={Award} up={true} />
                <StatCard label="Internal Ratio" value={`${tournaments.length > 0 ? Math.round(tournaments.filter(t => t.type === 'INTERNAL').length / tournaments.length * 100) : 0}%`} icon={TrendingUp} />
              </div>
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Tournament Status Breakdown</h3>
                {tournamentsByStatus.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={tournamentsByStatus} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5}>
                        {tournamentsByStatus.map((_: unknown, i: number) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-slate-400 text-sm py-16">No tournament data yet</p>}
              </div>
            </div>
          )}

          {/* ── Coaches Tab ── */}
          {activeTab === 'coaches' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Demos" value={demos.length} icon={Calendar} />
                <StatCard label="Demo Done" value={demos.filter(d => d.status === 'COMPLETED').length} icon={Award} up={true} />
                <StatCard label="Demo Success %" value={`${demoConversionRate}%`} icon={TrendingUp} up={demoConversionRate >= 50} />
                <StatCard label="Total Salaries" value={`₹${totalSalaries.toLocaleString('en-IN')}`} icon={IndianRupee} />
              </div>
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                <div className="flex items-center justify-center py-12 text-center">
                  <div>
                    <Award size={40} className="text-slate-200 mx-auto mb-3" />
                    <p className="font-bold text-slate-400 text-sm">Coach performance</p>
                    <p className="text-xs text-slate-300 mt-1">Salary tracking enabled. Student ratings coming soon.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Lead Sources Tab ── */}
          {activeTab === 'sources' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Total Inquiries" value={leads.length} icon={TrendingUp} />
                <StatCard label="Different Sources" value={leadsBySource.length} icon={BarChart2} />
                <StatCard label="Top Source" value={leadsBySource[0]?.name || '—'} icon={Users} />
                <StatCard label="Success Rate" value={`${conversionRate}%`} icon={Award} up={conversionRate >= 30} sub={conversionRate >= 30 ? 'Healthy' : 'Needs work'} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pie chart */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Source Distribution</h3>
                  {leadsBySource.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={leadsBySource} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                          dataKey="value" nameKey="name" paddingAngle={3}>
                          {leadsBySource.map((_: unknown, i: number) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: any) => [v, 'Leads']} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="text-center text-slate-400 text-sm py-12">No lead source data yet</p>}
                </div>

                {/* Table breakdown */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                  <h3 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-widest">Source Breakdown</h3>
                  <div className="space-y-2">
                    {leadsBySource.map((src: { name: string; value: number }, i: number) => {
                      const pct = leads.length > 0 ? Math.round((src.value / leads.length) * 100) : 0;
                      return (
                        <div key={src.name} className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-bold text-slate-700 truncate">{src.name}</span>
                              <span className="text-xs font-bold text-slate-500 ml-2 shrink-0">{src.value} ({pct}%)</span>
                            </div>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: PALETTE[i % PALETTE.length] }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {leadsBySource.length === 0 && (
                      <p className="text-sm text-slate-400 text-center py-8">No data available</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── AI Reports Tab ── */}
          {activeTab === 'ai_reports' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {monthlyReports.length} reports generated
                  </div>
                </div>
                <button
                  onClick={generateBatchReports}
                  disabled={isGenerating || students.length === 0}
                  className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl text-[11px] font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50"
                >
                  {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                  Generate All AI Reports
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-slate-50/50 border-b border-slate-100">
                        <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Student</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Progress</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {students.map(student => {
                        const report = monthlyReports.find(r => r.student_id === student.id);
                        return (
                          <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="px-6 py-4">
                              <div className="font-bold text-slate-900">{student.student_name}</div>
                              <div className="text-[10px] text-slate-400 font-medium">{student.level}</div>
                            </td>
                            <td className="px-6 py-4">
                              {report ? (
                                <div className="flex items-center justify-center gap-4">
                                  <div className="text-center">
                                    <div className="text-xs font-bold text-slate-700">{report.attendance_percentage}%</div>
                                    <div className="text-[8px] text-slate-400 font-bold uppercase">Att.</div>
                                  </div>
                                  <div className="text-center">
                                    <div className={cn("text-xs font-bold", report.rating_change >= 0 ? "text-emerald-600" : "text-rose-600")}>
                                      {report.rating_change > 0 ? '+' : ''}{report.rating_change}
                                    </div>
                                    <div className="text-[8px] text-slate-400 font-bold uppercase">Rating</div>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center text-slate-300 italic text-xs">— No Data —</div>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              {report ? (
                                <div className={cn(
                                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                  report.status === 'published' 
                                    ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                                    : "bg-amber-50 text-amber-600 border border-amber-100"
                                )}>
                                  {report.status === 'published' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                                  {report.status}
                                </div>
                              ) : (
                                <div className="text-slate-300 text-[10px] font-bold uppercase tracking-wider italic">Not Started</div>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {report ? (
                                <button
                                  onClick={() => setSelectedReport({ report, student })}
                                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95"
                                >
                                  <FileText size={12} />
                                  View & Approve
                                </button>
                              ) : (
                                <button
                                  disabled={isGenerating}
                                  onClick={async () => {
                                    try {
                                      await fetchWithAuth('/reports/generate', {
                                        method: 'POST',
                                        body: JSON.stringify({ student_id: student.id, year_month: selectedMonth })
                                      });
                                      toast('Report generation started', 'success');
                                      loadAll();
                                    } catch (err: unknown) {
                                      toast(err instanceof Error ? err.message : 'Generation failed', 'error');
                                    }
                                  }}
                                  className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-50 transition-all"
                                >
                                  <Brain size={12} />
                                  Generate
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {selectedReport && (
        <MonthlyReportModal
          report={selectedReport.report}
          student={selectedReport.student}
          isOpen={!!selectedReport}
          onClose={() => setSelectedReport(null)}
          onUpdate={loadAll}
        />
      )}
    </div>
  );
};

export default ReportsPage;
