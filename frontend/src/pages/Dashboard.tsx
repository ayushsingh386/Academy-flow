import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { 
  Users, UserPlus, DollarSign, Target, Zap,
  Sparkles, BookOpen, TrendingUp, MessageSquare, CreditCard, ChevronRight, Loader2,
  Calendar, Clock, Shield, Plus, CheckCircle, Magnet, AlertCircle
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell,
} from 'recharts';
import TodayTasks from '../components/TodayTasks';
import { SkeletonStat, SkeletonChart } from '../components/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { fetchWithAuth } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import AddLeadModal from '../components/AddLeadModal';
import AddStudentModal from '../components/AddStudentModal';

// ── AI Quick Action Widget ──────────────────────────────────────────────
const AiQuickActions: React.FC = () => {
  const navigate = useNavigate();
  const [scoring, setScoring] = useState(false);
  const [scoreResult, setScoreResult] = useState<{ scored: number } | null>(null);

  const scoreAllLeads = async () => {
    setScoring(true);
    try {
      const res = await fetchWithAuth('/ai/score-all-leads', { method: 'POST' });
      setScoreResult({ scored: res.scored || 0 });
      setTimeout(() => setScoreResult(null), 4000);
    } catch { /* ignore */ }
    finally { setScoring(false); }
  };

  return (
    <div className="bg-slate-900 rounded-2xl p-8 text-white relative overflow-hidden shadow-xl shadow-slate-900/20">
      <div className="absolute -top-10 -right-10 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
      <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl" />
      <div className="relative">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/10">
            <Sparkles size={20} className="text-white animate-pulse" />
          </div>
          <div>
            <p className="text-[10px] font-semibold text-blue-400 uppercase tracking-[0.3em]">AI Engine</p>
            <p className="text-lg font-semibold text-white italic">Smart Copilot</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <button
            onClick={scoreAllLeads}
            disabled={scoring}
            className="w-full flex items-center justify-between p-4 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.05] rounded-xl transition-all group active:scale-[0.98]"
          >
            <div className="flex items-center gap-4 text-left">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform">
                <TrendingUp size={18} />
              </div>
              <div>
                <p className="text-[13px] font-bold text-white uppercase tracking-tight">Who to call?</p>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">Prioritize high-interest parents</p>
              </div>
            </div>
            {scoring ? <Loader2 size={16} className="animate-spin text-blue-400" /> : <ChevronRight size={16} className="text-slate-600 group-hover:text-white group-hover:translate-x-1 transition-all" />}
          </button>

          {scoreResult && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-[11px] font-bold text-emerald-400 flex items-center gap-3 animate-in slide-in-from-top-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Scored {scoreResult.scored} leads successfully!
            </div>
          )}

          {[
            { icon: BookOpen,       color: 'text-indigo-400',  label: 'Lesson Planner', sub: 'Generate curriculum targets', path: '/syllabus' },
            { icon: MessageSquare,  color: 'text-emerald-400', label: 'Draft Feedback', sub: 'AI messages for parents',       path: '/students' },
            { icon: CreditCard,     color: 'text-amber-400',   label: 'Revenue Sync',  sub: 'Check subscription health',       path: '/subscription' },
          ].map(item => (
            <button
              key={item.label}
              onClick={() => navigate(item.path)}
              className="w-full flex items-center justify-between p-4 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.05] rounded-xl transition-all group active:scale-[0.98]"
            >
              <div className="flex items-center gap-4 text-left">
                <div className={`w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center ${item.color} group-hover:scale-110 transition-transform`}>
                  <item.icon size={18} />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-white uppercase tracking-tight">{item.label}</p>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">{item.sub}</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-600 group-hover:text-white group-hover:translate-x-1 transition-all" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ── Subscription Status Banner ─────────────────────────────────────────
const SubscriptionBanner: React.FC = () => {
  const navigate = useNavigate();
  const [usage, setUsage] = useState<{ plan: string } | null>(null);

  useEffect(() => {
    fetchWithAuth('/subscription/current').then(setUsage).catch(() => {});
  }, []);

  if (!usage || usage.plan !== 'FREE') return null;

  return (
    <div className="p-4 bg-blue-600 rounded-2xl text-white flex items-center justify-between flex-wrap gap-4">
      <div className="flex items-center gap-3">
        <Zap size={20} className="text-amber-300" />
        <div>
          <p className="font-bold text-sm">You're on the Free Plan</p>
          <p className="text-[10px] text-blue-200 font-medium">Upgrade to unlock AI features, Lichess sync &amp; more for ₹2,000/month</p>
        </div>
      </div>
      <button onClick={() => navigate('/subscription')} className="px-5 py-2.5 bg-white text-blue-600 rounded-xl font-bold text-sm hover:shadow-lg transition-all active:scale-95">
        Upgrade Now →
      </button>
    </div>
  );
};

// ── Main Dashboard ─────────────────────────────────────────────────────
const DashboardPage = () => {
  const { role, academy, permissions } = useAuth();
  const hasPermission = (p: string) => {
    if (role === 'Owner') return true;
    if (!permissions || permissions.length === 0) return false;
    if (permissions.includes('*')) return true;
    if (permissions.includes(p)) return true;
    // Hierarchical check: if asking for "Dashboard: Stats", "Dashboard" permission is enough
    if (p.includes(':')) {
      const parent = p.split(':')[0];
      if (permissions.includes(parent)) return true;
    }
    return false;
  };
  const navigate = useNavigate();
  const [dbStats, setDbStats] = useState<{
    leadCount: number;
    studentCount: number;
    totalRevenue: number;
    levels: Record<string, number>;
  } | null>(null);
  const [leadTrendData, setLeadTrendData] = useState<{ month: string; leads: number; enrolled: number }[]>([]);
  const [erpStats, setErpStats] = useState<{
    demosScheduled: number; demosCompleted: number;
    pendingFollowUps: number; openEmergencies: number;
    extraSessionsUpcoming: number;
    coachesCount: number; batchesCount: number;
  } | null>(null);

  const [atRiskData, setAtRiskData] = useState<{
    threshold: number;
    atRiskStudents: { student_id: string; name: string; phone: string; present: number; total: number; attendancePercentage: number }[];
  } | null>(null);

  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);

  const loadERP = useCallback(async () => {
    try {
      const [demos, followUps, emergencies, sessions, coaches, batches] = await Promise.all([
        fetchWithAuth('/demos').catch(() => []),
        fetchWithAuth('/follow-ups?status=pending').catch(() => []),
        fetchWithAuth('/emergency-logs/open-count').catch(() => ({ count: 0 })),
        fetchWithAuth('/extra-sessions?status=SCHEDULED').catch(() => []),
        fetchWithAuth('/coaches').catch(() => []),
        fetchWithAuth('/batches').catch(() => []),
      ]);
      const demoArr: { status: string }[] = Array.isArray(demos) ? demos : [];
      setErpStats({
        demosScheduled: demoArr.filter(d => d.status === 'SCHEDULED').length,
        demosCompleted: demoArr.filter(d => d.status === 'COMPLETED').length,
        pendingFollowUps: Array.isArray(followUps) ? followUps.length : 0,
        openEmergencies: (emergencies as { count: number })?.count ?? 0,
        extraSessionsUpcoming: Array.isArray(sessions) ? sessions.length : 0,
        coachesCount: Array.isArray(coaches) ? coaches.length : 0,
        batchesCount: Array.isArray(batches) ? batches.length : 0,
      });
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!academy) return;
      try {
        const [statsData, trends, atRisk] = await Promise.all([
          fetchWithAuth('/academies/stats'),
          fetchWithAuth('/academies/lead-trends'),
          fetchWithAuth('/students/at-risk').catch(() => null)
        ]);
        setDbStats(statsData);
        setLeadTrendData(trends);
        if (atRisk) setAtRiskData(atRisk);
      } catch (err: unknown) {
        console.error('Dashboard load error', err instanceof Error ? err.message : 'Unknown error');
      }
    };
    load();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadERP();
  }, [academy, loadERP]);

  const stats = [
    ...(hasPermission('Dashboard: Stats') ? [
      { title: 'All Inquiries',  value: dbStats?.leadCount ?? '0',    change: '+0%', isPositive: true,  icon: UserPlus,    color: 'bg-blue-500',    lightColor: 'bg-blue-50' },
      { title: 'All Students',   value: dbStats?.studentCount ?? '0', change: '+0%', isPositive: true,  icon: Users,       color: 'bg-emerald-500', lightColor: 'bg-emerald-50' },
    ] : []),
    ...(hasPermission('Dashboard: Revenue') ? [{ title: 'Total Collection',    value: `₹${dbStats?.totalRevenue?.toLocaleString() ?? '0'}`, change: '+0%', isPositive: true, icon: DollarSign, color: 'bg-amber-500', lightColor: 'bg-amber-50' }] : []),
    ...(hasPermission('Dashboard: Stats') ? [
      { title: 'Success Rate',     value: dbStats?.leadCount ? `${((dbStats.studentCount / dbStats.leadCount) * 100).toFixed(1)}%` : '0%', change: '0%', isPositive: true, icon: Target, color: 'bg-purple-500', lightColor: 'bg-purple-50' },
    ] : []),
  ];

  const studentLevelData = dbStats?.levels ? [
    { name: 'Beginner',     value: dbStats.levels.Beginner || 0 },
    { name: 'Intermediate', value: dbStats.levels.Intermediate || 0 },
    { name: 'Advanced',     value: dbStats.levels.Advanced || 0 },
    { name: 'Elite',        value: dbStats.levels.Elite || 0 },
  ] : [{ name: 'Beginner', value: 0 }, { name: 'Intermediate', value: 0 }, { name: 'Advanced', value: 0 }, { name: 'Elite', value: 0 }];

  const totalStudents = dbStats?.studentCount || 0;
  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="p-4 sm:p-6 space-y-6 sm:space-y-8 max-w-7xl mx-auto"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight flex items-center gap-4">
            <Zap className="text-blue-600 fill-blue-600" size={28} />
            {role} Hub
          </h1>
          <p className="text-sm font-medium text-slate-400 mt-1">
            System pulse: Normal. All modules synchronized.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100 text-[10px] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            System Live
          </div>
        </div>
      </div>

      {/* Quick Actions Bar */}
      {hasPermission('Dashboard: Operations') && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button 
            onClick={() => setIsAddLeadOpen(true)}
            className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl hover:border-blue-200 hover:shadow-lg hover:shadow-blue-500/5 transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
                <Magnet size={18} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">Add Inquiry</p>
                <p className="text-[10px] text-slate-400 font-medium">New prospect</p>
              </div>
            </div>
            <Plus size={14} className="text-slate-300 group-hover:text-blue-600" />
          </button>

          <button 
            onClick={() => setIsAddStudentOpen(true)}
            className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-500/5 transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                <CheckCircle size={18} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">Enrollment</p>
                <p className="text-[10px] text-slate-400 font-medium">Convert inquiry</p>
              </div>
            </div>
            <Plus size={14} className="text-slate-300 group-hover:text-emerald-600" />
          </button>

          <button 
            onClick={() => navigate('/demos')}
            className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl hover:border-amber-200 hover:shadow-lg hover:shadow-amber-500/5 transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-all">
                <Calendar size={18} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">Demo Calendar</p>
                <p className="text-[10px] text-slate-400 font-medium">View sessions</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-slate-300 group-hover:text-amber-600" />
          </button>
        </div>
      )}

      {/* Main Stats Grid */}
      {hasPermission('Dashboard: Stats') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {dbStats ? stats.map((stat, i) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/40 group hover:border-blue-100 transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-2xl ${stat.lightColor} ${stat.color.replace('bg-', 'text-')} transition-all group-hover:scale-110`}>
                  <stat.icon size={20} />
                </div>
                <div className={`flex items-center gap-1 px-2 py-1 rounded-lg ${stat.isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'} text-[10px] font-bold`}>
                  {stat.change}
                </div>
              </div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.title}</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{stat.value}</h3>
            </motion.div>
          )) : (
            [...Array(4)].map((_, i) => <SkeletonStat key={i} />)
          )}
        </div>
      )}

      {/* Subscription Banner */}
      <SubscriptionBanner />

      {/* Onboarding Wizard (Empty State) */}
      {dbStats && dbStats.studentCount === 0 && dbStats.leadCount === 0 && (role === 'Owner' || role === 'Admin') && (
        <div className="bg-blue-600 rounded-2xl p-6 sm:p-8 text-white shadow-xl shadow-blue-600/10 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-md">
              <h2 className="text-3xl font-bold tracking-tight leading-tight">Initialize AcademyFlow.</h2>
              <p className="text-blue-100 mt-3 text-sm font-medium">Follow the tactical roadmap to activate your premium management suite.</p>
            </div>
            <div className="flex flex-col gap-4 w-full md:w-auto">
              {/* Step 1: Add Coach */}
              <button 
                onClick={() => navigate('/coaches')}
                className={`flex items-center justify-between gap-6 px-6 py-4 rounded-xl transition-all w-full md:w-80 ${(erpStats?.coachesCount || 0) > 0 ? 'bg-white/10 border border-white/20' : 'bg-white text-blue-600 shadow-lg hover:scale-105 active:scale-95'}`}
              >
                <div className="flex items-center gap-4 text-left">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${(erpStats?.coachesCount || 0) > 0 ? 'bg-emerald-500 text-white' : 'bg-blue-100 text-blue-600'}`}>
                    {(erpStats?.coachesCount || 0) > 0 ? <CheckCircle size={16} /> : '1'}
                  </div>
                  <div>
                    <p className={`font-bold text-sm ${(erpStats?.coachesCount || 0) > 0 ? 'text-white' : 'text-slate-900'}`}>Add Your First Coach</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${(erpStats?.coachesCount || 0) > 0 ? 'text-white/60' : 'text-slate-500'}`}>Required for batches</p>
                  </div>
                </div>
                <ChevronRight size={18} className={(erpStats?.coachesCount || 0) > 0 ? 'text-white/40' : 'text-blue-400'} />
              </button>

              {/* Step 2: Create Batch */}
              <button 
                onClick={() => navigate('/batches')}
                className={`flex items-center justify-between gap-6 px-6 py-4 rounded-xl transition-all w-full md:w-80 ${(erpStats?.batchesCount || 0) > 0 ? 'bg-white/10 border border-white/20' : ((erpStats?.coachesCount || 0) > 0 ? 'bg-white text-blue-600 shadow-lg hover:scale-105 active:scale-95' : 'bg-white/5 border border-white/10 text-white/50 cursor-not-allowed')}`}
              >
                <div className="flex items-center gap-4 text-left">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${(erpStats?.batchesCount || 0) > 0 ? 'bg-emerald-500 text-white' : ((erpStats?.coachesCount || 0) > 0 ? 'bg-blue-100 text-blue-600' : 'bg-white/10 text-white/50')}`}>
                    {(erpStats?.batchesCount || 0) > 0 ? <CheckCircle size={16} /> : '2'}
                  </div>
                  <div>
                    <p className={`font-bold text-sm ${(erpStats?.batchesCount || 0) > 0 ? 'text-white' : ((erpStats?.coachesCount || 0) > 0 ? 'text-slate-900' : 'text-white/50')}`}>Create a Class Batch</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${(erpStats?.batchesCount || 0) > 0 ? 'text-white/60' : ((erpStats?.coachesCount || 0) > 0 ? 'text-slate-500' : 'text-white/40')}`}>Required for students</p>
                  </div>
                </div>
                <ChevronRight size={18} className={(erpStats?.batchesCount || 0) > 0 ? 'text-white/40' : ((erpStats?.coachesCount || 0) > 0 ? 'text-blue-400' : 'text-white/20')} />
              </button>

              {/* Step 3: Add Lead */}
              <button 
                onClick={() => navigate('/leads')}
                className={`flex items-center justify-between gap-6 px-6 py-4 rounded-xl transition-all w-full md:w-80 ${(dbStats?.leadCount || 0) > 0 ? 'bg-white/10 border border-white/20' : ((erpStats?.batchesCount || 0) > 0 ? 'bg-white text-blue-600 shadow-lg hover:scale-105 active:scale-95' : 'bg-white/5 border border-white/10 text-white/50 cursor-not-allowed')}`}
              >
                <div className="flex items-center gap-4 text-left">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${(dbStats?.leadCount || 0) > 0 ? 'bg-emerald-500 text-white' : ((erpStats?.batchesCount || 0) > 0 ? 'bg-blue-100 text-blue-600' : 'bg-white/10 text-white/50')}`}>
                    {(dbStats?.leadCount || 0) > 0 ? <CheckCircle size={16} /> : '3'}
                  </div>
                  <div>
                    <p className={`font-bold text-sm ${(dbStats?.leadCount || 0) > 0 ? 'text-white' : ((erpStats?.batchesCount || 0) > 0 ? 'text-slate-900' : 'text-white/50')}`}>Add Your First Lead</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${(dbStats?.leadCount || 0) > 0 ? 'text-white/60' : ((erpStats?.batchesCount || 0) > 0 ? 'text-slate-500' : 'text-white/40')}`}>Start growing your academy</p>
                  </div>
                </div>
                <ChevronRight size={18} className={(dbStats?.leadCount || 0) > 0 ? 'text-white/40' : ((erpStats?.batchesCount || 0) > 0 ? 'text-blue-400' : 'text-white/20')} />
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Today's Focus (ERP Status) */}
      {hasPermission('Dashboard: Operations') && (
        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
          <div className="flex items-center justify-between mb-4 px-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
              <Clock size={14} className="text-blue-600" />
              Today's Focus
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Trials Booked', value: erpStats?.demosScheduled ?? '—', icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50', path: '/demos' },
              { label: 'Trials Over', value: erpStats?.demosCompleted ?? '—', icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', path: '/demos' },
              { label: 'Follow-Ups', value: erpStats?.pendingFollowUps ?? '—', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', path: '/leads', pulse: (erpStats?.pendingFollowUps ?? 0) > 0 },
              { label: 'Extra', value: erpStats?.extraSessionsUpcoming ?? '—', icon: Plus, color: 'text-purple-600', bg: 'bg-purple-50', path: '/extra-sessions' },
              { label: 'Alerts', value: erpStats?.openEmergencies ?? '—', icon: Shield, color: 'text-red-600', bg: 'bg-red-50', path: '/emergency-log', pulse: (erpStats?.openEmergencies ?? 0) > 0 },
            ].map(w => (
              <button key={w.label} onClick={() => navigate(w.path)}
                className="bg-white rounded-xl border border-slate-100 p-3 sm:p-4 flex flex-col gap-1.5 sm:gap-2 hover:border-blue-200 transition-all text-left">
                <div className={`w-7 h-7 sm:w-8 sm:h-8 ${w.bg} rounded-lg flex items-center justify-center relative`}>
                  <w.icon size={12} className={w.color} />
                  {w.pulse && <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse border-2 border-white" />}
                </div>
                <div>
                  <p className="text-base sm:text-lg font-bold text-slate-900 leading-tight">{w.value}</p>
                  <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">{w.label}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* At-Risk Students Widget */}
      {hasPermission('Dashboard: Operations') && atRiskData && atRiskData.atRiskStudents.length > 0 && (
        <div className="bg-rose-50 p-6 rounded-2xl border border-rose-100 mt-6">
          <div className="flex items-center justify-between mb-4 px-2">
            <div>
              <h3 className="text-xs font-bold text-rose-900 uppercase tracking-widest flex items-center gap-2">
                <AlertCircle size={14} className="text-rose-600" />
                Students at Risk
              </h3>
              <p className="text-[10px] font-medium text-rose-500 mt-1">Attendance below {atRiskData.threshold}% in last 30 days</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {atRiskData.atRiskStudents.map(student => (
              <div key={student.student_id} className="bg-white rounded-xl border border-rose-100 p-4 flex flex-col gap-2 hover:border-rose-200 transition-all text-left shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm font-bold text-slate-900 leading-tight">{student.name}</p>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">{student.phone}</p>
                  </div>
                  <div className="px-2 py-1 bg-rose-100 text-rose-700 rounded-md text-[10px] font-bold">
                    {student.attendancePercentage}%
                  </div>
                </div>
                <div className="mt-2 text-[10px] font-medium text-slate-500">
                  Attended {student.present} of {student.total} sessions
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts + AI Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 pb-4">
        {/* Lead Velocity Chart */}
        {hasPermission('Dashboard: Analytics') ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="lg:col-span-2 p-5 sm:p-8 bg-white rounded-2xl shadow-sm border border-slate-100"
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Academy Velocity</h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Growth Conversion Engine</p>
              </div>
            </div>
            {leadTrendData.length === 0 ? (
              <SkeletonChart height={280} />
            ) : (
              <div className="h-[280px] w-full relative">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={leadTrendData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f8fafc" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                    <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px -8px rgba(0,0,0,0.12)', padding: '12px' }} />
                    <Bar dataKey="leads" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={22} />
                    <Bar dataKey="enrolled" fill="#10b981" radius={[6, 6, 0, 0]} barSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </motion.div>
        ) : <div className="lg:col-span-2" />}

        <div className="space-y-6">
          {hasPermission('Dashboard: Tasks') && <TodayTasks />}
          {hasPermission('Dashboard: Analytics') && (
            <div className="p-5 bg-white rounded-2xl shadow-sm border border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Student Levels</h3>
              <div className="h-[140px] w-full relative mt-2">
                <ResponsiveContainer width="100%" height={140}>
                  <PieChart>
                    <Pie data={studentLevelData} cx="50%" cy="50%" innerRadius={40} outerRadius={55} paddingAngle={8} dataKey="value" stroke="none">
                      {studentLevelData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-bold text-slate-900">{totalStudents}</span>
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
                </div>
              </div>
            </div>
          )}
          {hasPermission('Dashboard: AI') && <AiQuickActions />}
        </div>
      </div>

      {/* Modals */}
      <AddLeadModal isOpen={isAddLeadOpen} onClose={() => setIsAddLeadOpen(false)} />
      <AddStudentModal isOpen={isAddStudentOpen} onClose={() => setIsAddStudentOpen(false)} onSuccess={() => { setIsAddStudentOpen(false); loadERP(); }} />
    </motion.div>
  );
};

export default DashboardPage;
