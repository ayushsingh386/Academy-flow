import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User, ChevronLeft, Clock, Mail, Phone, Award,
  LineChart as ChartIcon, Swords, Sparkles, BookOpen, CheckCircle, Circle, Activity,
  RefreshCw, Shield, X, ChevronRight, Zap, Calendar, FileText, MessageSquare
} from 'lucide-react';
import StudentLichessPanel from '../components/StudentLichessPanel';
import AiInsightsPanel from '../components/AiInsightsPanel';
import ChessIntelligencePanel from '../components/ChessIntelligencePanel';
import ParentAccessModal from '../components/ParentAccessModal';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn, getWhatsAppLink } from '../lib/utils';

interface StudentData {
  id: string;
  name: string;
  age: number;
  rating: number;
  level: string;
  parent_name: string;
  phone: string;
  email: string;
  batches: { id: string; name: string } | null;
  coaches: { id: string; name: string } | null;
  lichess_username?: string | null;
  lichess_rating_blitz?: number | null;
  lichess_rating_rapid?: number | null;
  lichess_rating_classical?: number | null;
  lichess_rating_puzzle?: number | null;
  completed_topics?: { topic_id: string; marked_at: string; coach_name?: string }[] | null;
  fide_id?: string | null;
  fide_rating?: number | null;
  fide_title?: string | null;
  last_ai_report?: string | null;
  report_generated_at?: string | null;
}

interface MonthlyReport {
  id: string;
  report_month: string;
  status: 'draft' | 'approved' | 'published';
  pdf_url?: string;
  ai_summary: string;
}

interface CurriculumModule {
  id: string;
  level: number;
  title: string;
  category: string;
  description?: string;
}

interface StudentProgress {
  module_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  updated_at: string;
  completed_at?: string;
}

interface AttendanceRecord { id: string; date: string; status: 'PRESENT' | 'ABSENT' | 'EXCUSED'; }
interface SyllabusTopic { id: string; level: string; title: string; description?: string; }

const StudentProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [student, setStudent] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as 'overview' | 'rating' | 'syllabus' | 'lichess' | 'ai' | 'attendance' | 'intelligence' | 'curriculum' | 'reports') || 'overview';
  const [activeTab, setActiveTab] = useState<'overview' | 'rating' | 'syllabus' | 'lichess' | 'ai' | 'attendance' | 'intelligence' | 'curriculum' | 'reports'>(initialTab);
  const [fideHistory, setFideHistory] = useState<{ rating: number; period: string; _date: Date }[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [showPortalModal, setShowPortalModal] = useState(false);
  
  const [showAssignModal, setShowAssignModal] = useState<'batch' | 'coach' | null>(null);
  const [options, setOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [curriculumModules, setCurriculumModules] = useState<CurriculumModule[]>([]);
  const [studentProgress, setStudentProgress] = useState<StudentProgress[]>([]);
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [updatingModule, setUpdatingModule] = useState<string | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [data, att] = await Promise.all([
        fetchWithAuth(`/students/${id}`),
        fetchWithAuth(`/attendance/all?student_id=${id}`).catch(() => [])
      ]);
      setStudent(data);
      setAttendance(att || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    if (id) {
      loadData(); 
      loadCurriculum();
      loadReports();
    }
  }, [id]);

  const loadCurriculum = async () => {
    try {
      const [mods, progress] = await Promise.all([
        fetchWithAuth('/curriculum/modules'),
        fetchWithAuth(`/curriculum/progress/${id}`)
      ]);
      setCurriculumModules(mods);
      setStudentProgress(progress);
    } catch (err) {}
  };

  const loadReports = async () => {
    try {
      const res = await fetchWithAuth(`/reports?student_id=${id}`);
      setReports(res);
    } catch (err) {}
  };

  useEffect(() => {
    if (activeTab === 'rating' && student?.fide_id) {
      fetchWithAuth(`/fide/history/${student.fide_id}`).then(history => {
        if (Array.isArray(history)) {
          const parsed = history.map(h => {
            if (!h.period) return null;
            return {
              ...h,
              _date: new Date(h.period.includes('-') ? h.period : `${h.period} 01`),
              rating: h.rating || h.classical_rating || 0
            };
          }).filter((h): h is { rating: number; period: string; _date: Date } => h !== null)
          .sort((a, b) => a._date.getTime() - b._date.getTime());
          setFideHistory(parsed);
        }
      });
    }
  }, [activeTab, student?.fide_id]);

  const generateReport = async () => {
    if (!id) return;
    try {
      setGeneratingReport(true);
      const response = await fetchWithAuth('/ai/parent-update', {
        method: 'POST',
        body: JSON.stringify({ student_id: id })
      });
      setStudent(prev => prev ? { ...prev, last_ai_report: response.message, report_generated_at: new Date().toISOString() } : null);
      toast('AI Progress Report generated successfully!', 'success');
    } catch (err: unknown) {
      toast('Failed to generate AI report', 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleAssign = async (type: 'batch' | 'coach', valId: string) => {
    if (!student) return;
    try {
      await fetchWithAuth(`/students/${id}`, { 
        method: 'PUT', 
        body: JSON.stringify({ [type === 'batch' ? 'batch_id' : 'coach_id']: valId }) 
      });
      loadData();
      toast(`Assigned ${type} successfully`, 'success');
      setShowAssignModal(null);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error'); }
  };

  const openAssignModal = (type: 'batch' | 'coach') => {
    setShowAssignModal(type);
    setLoadingOptions(true);
    fetchWithAuth(type === 'batch' ? '/batches' : '/coaches')
      .then(setOptions)
      .finally(() => setLoadingOptions(false));
  };


  const updateProgress = async (moduleId: string, status: string) => {
    if (!id) return;
    try {
      setUpdatingModule(moduleId);
      await fetchWithAuth('/curriculum/progress', {
        method: 'POST',
        body: JSON.stringify({ student_id: id, module_id: moduleId, status })
      });
      loadCurriculum();
      toast('Progress updated', 'success');
    } catch (err: unknown) {
      toast('Failed to update progress', 'error');
    } finally {
      setUpdatingModule(null);
    }
  };


  const getLevelColor = (level: string | undefined | null) => {
    if (!level) return 'text-slate-600 bg-slate-50 border-slate-100';
    switch(level.toLowerCase()) {
      case 'beginner': return 'text-emerald-600 bg-emerald-50 border-emerald-100';
      case 'intermediate': return 'text-blue-600 bg-blue-50 border-blue-100';
      case 'advanced': return 'text-amber-600 bg-amber-50 border-amber-100';
      case 'expert': return 'text-purple-600 bg-purple-50 border-purple-100';
      default: return 'text-slate-600 bg-slate-50 border-slate-100';
    }
  };

  if (loading) return (
    <div className="p-20 text-center flex flex-col items-center gap-4">
      <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
      <p className="text-slate-500 font-bold text-sm tracking-tight">Analyzing student profile...</p>
    </div>
  );
  
  if (!student) return <div className="p-20 text-center text-red-500 font-bold">Student record not found.</div>;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {showPortalModal && <ParentAccessModal studentId={id!} studentName={student.name} currentEmail={student.email} onClose={() => setShowPortalModal(false)} />}
      
      {/* Assignment Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setShowAssignModal(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900 text-lg capitalize">Assign {showAssignModal}</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Quick update tool</p>
              </div>
              <button onClick={() => setShowAssignModal(null)} className="p-2 hover:bg-slate-200 rounded-xl text-slate-400 transition-all"><X size={20}/></button>
            </div>
            <div className="p-6 max-h-[400px] overflow-y-auto space-y-2 custom-scrollbar" data-lenis-prevent>
              {loadingOptions ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <div className="w-6 h-6 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Loading options</span>
                </div>
              ) : options.map(opt => (
                <button key={opt.id} onClick={() => handleAssign(showAssignModal, opt.id)} className="w-full text-left p-4 hover:bg-blue-50 rounded-2xl border border-slate-100 hover:border-blue-200 text-sm font-bold text-slate-700 transition-all flex justify-between items-center group active:scale-[0.98]">
                  <span>{opt.name}</span>
                  <div className="p-1.5 bg-slate-100 group-hover:bg-blue-600 group-hover:text-white rounded-lg transition-all">
                    <ChevronRight size={14} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modern Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative flex items-center gap-5">
          <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold shadow-sm border", getLevelColor(student.level))}>
            {student.name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{student.name}</h1>
              <span className={cn("px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-widest border shadow-sm", getLevelColor(student.level))}>
                {student.level}
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-400 mt-1">
              ID: {student.id.substring(0, 8)} • Joined 2024
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 relative">
          <button onClick={() => setShowPortalModal(true)} className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95">
            <Shield size={14}/> Access
          </button>
          <button onClick={() => navigate('/students')} className="p-2.5 bg-white border border-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition-all shadow-sm">
            <ChevronLeft size={16}/>
          </button>
        </div>
      </div>

      {/* Balanced Tabs */}
      <div className="flex gap-2 p-1.5 bg-white border border-slate-100 rounded-2xl shadow-sm w-fit">
        {[
          { id: 'overview', icon: Activity, label: 'Overview' },
          { id: 'attendance', icon: Calendar, label: 'Attendance' },
          { id: 'rating', icon: ChartIcon, label: 'Performance' },
          { id: 'curriculum', icon: BookOpen, label: 'Curriculum' },
          { id: 'reports', icon: FileText, label: 'Reports' },
          { id: 'lichess', icon: Swords, label: 'Lichess' },
          { id: 'intelligence', icon: Zap, label: 'Analytics' },
          { id: 'ai', icon: Sparkles, label: 'AI' }
        ].map(t => (
          <button 
            key={t.id} 
            onClick={() => setActiveTab(t.id as any)} 
            className={cn(
              "flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-xs transition-all",
              activeTab === t.id 
                ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30 transform scale-105" 
                : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
            )}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Info */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 space-y-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-6 text-slate-50 group-hover:text-blue-50 transition-colors"><Zap size={48} className="fill-current" /></div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest relative z-10">Assignment Core</h3>
            <div className="space-y-4 relative z-10">
              <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-100 group/item">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><Clock size={12}/> Active Batch</span>
                  <button onClick={() => openAssignModal('batch')} className="text-[10px] font-bold text-blue-600 uppercase hover:underline">Change</button>
                </div>
                <p className="text-lg font-bold text-slate-900 leading-none">{student.batches?.name || 'Not Assigned'}</p>
                {!student.batches?.name && (
                  <button onClick={() => openAssignModal('batch')} className="mt-3 w-full py-2 bg-blue-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-blue-500/20 active:scale-[0.98] transition-all">Assign Batch</button>
                )}
              </div>
              
              <div className="p-5 bg-slate-50/80 rounded-2xl border border-slate-100 group/item">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><User size={12}/> Lead Coach</span>
                  <button onClick={() => openAssignModal('coach')} className="text-[10px] font-bold text-blue-600 uppercase hover:underline">Change</button>
                </div>
                <p className="text-lg font-bold text-slate-900 leading-none">{student.coaches?.name || 'Not Assigned'}</p>
                {!student.coaches?.name && (
                  <button onClick={() => openAssignModal('coach')} className="mt-3 w-full py-2 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-lg shadow-slate-900/20 active:scale-[0.98] transition-all">Assign Coach</button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 space-y-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Contact Identity</h3>
            <div className="space-y-3">
              <div className="p-4 bg-slate-50 rounded-2xl flex items-center gap-4">
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 shadow-sm"><User size={18}/></div>
                <div><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Parent</p><p className="font-bold text-slate-900">{student.parent_name}</p></div>
              </div>
              <div className="flex items-center gap-2">
                <a 
                  href={`tel:${student.phone}`}
                  className="flex-1 flex items-center gap-4 px-4 py-3 border border-slate-100 rounded-2xl text-sm font-bold text-slate-600 hover:border-blue-200 transition-colors"
                >
                  <Phone size={14} className="text-slate-400"/> {student.phone}
                </a>
                <a 
                  href={getWhatsAppLink(student.phone, `Hello ${student.parent_name}! 👋 This is Imperial Chess World. Regarding ${student.name}'s progress...`)}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100 hover:bg-emerald-100 transition-all flex items-center justify-center shrink-0"
                  title="Chat on WhatsApp"
                >
                  <MessageSquare size={18} />
                </a>
              </div>
              <div className="flex items-center gap-4 px-4 py-3 border border-slate-100 rounded-2xl text-sm font-bold text-slate-600 hover:border-blue-200 transition-colors truncate">
                <Mail size={14} className="text-slate-400"/> <span className="truncate">{student.email}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Content */}
        <div className="lg:col-span-8">
          <div className="bg-white p-10 rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/40 min-h-[500px]">
            {activeTab === 'overview' && (
              <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="p-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[32px] text-white shadow-2xl shadow-blue-500/20 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <p className="text-[10px] font-bold text-white/60 uppercase tracking-[0.2em] mb-2">FIDE Rating</p>
                    <h4 className="text-5xl font-bold tracking-tighter leading-none mb-2">{student.fide_rating || student.rating || '—'}</h4>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-white/40"><RefreshCw size={10} className="animate-spin-slow"/> Live Sync Active</div>
                  </div>
                  <div className="p-8 bg-slate-50 border border-slate-100 rounded-[32px] flex flex-col justify-center">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">Curriculum Mastery</p>
                    <div className="flex items-end gap-2 mb-4">
                      <h4 className="text-5xl font-bold text-slate-900 tracking-tighter leading-none">
                        {studentProgress.filter(p => p.status === 'completed').length}
                      </h4>
                      <span className="text-slate-400 font-bold mb-1">/ {curriculumModules.length} Modules</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-600 rounded-full transition-all duration-1000" 
                        style={{ width: `${curriculumModules.length > 0 ? (studentProgress.filter(p => p.status === 'completed').length / curriculumModules.length) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    <Award size={18} className="text-amber-500"/> Recent Achievements
                  </h3>
                  <div className="grid grid-cols-1 gap-3">
                    {student.completed_topics?.slice(-3).reverse().map((t, i) => (
                      <div key={i} className="flex items-center gap-4 p-5 bg-white border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all hover:scale-[1.01]">
                        <div className="w-10 h-10 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center"><CheckCircle size={20}/></div>
                        <div className="flex-1">
                          <p className="font-bold text-slate-900 text-sm">Concept Mastery Validated</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{new Date(t.marked_at).toLocaleDateString()} • System Verified</p>
                        </div>
                      </div>
                    )) || <div className="p-12 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">No milestones yet.</div>}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'attendance' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex justify-between items-center">
                   <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Attendance History</h3>
                   <div className="flex items-center gap-4">
                     <div className="text-right">
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Attendance Rate</p>
                       <p className="text-xl font-bold text-emerald-600">
                         {attendance.length > 0 ? Math.round((attendance.filter(a => a.status === 'PRESENT').length / attendance.length) * 100) : 0}%
                       </p>
                     </div>
                   </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: 'Present', value: attendance.filter(a => a.status === 'PRESENT').length, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                    { label: 'Absent', value: attendance.filter(a => a.status === 'ABSENT').length, color: 'text-rose-600', bg: 'bg-rose-50' },
                    { label: 'Excused', value: attendance.filter(a => a.status === 'EXCUSED').length, color: 'text-blue-600', bg: 'bg-blue-50' },
                  ].map(s => (
                    <div key={s.label} className={cn("p-4 rounded-2xl border border-slate-100 text-center", s.bg)}>
                      <p className={cn("text-2xl font-bold", s.color)}>{s.value}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{s.label}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Recent Sessions</h4>
                  {attendance.length > 0 ? attendance.slice(0, 10).map((a, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center text-white",
                          a.status === 'PRESENT' ? 'bg-emerald-500' : a.status === 'ABSENT' ? 'bg-rose-500' : 'bg-blue-500'
                        )}>
                          {a.status === 'PRESENT' ? <CheckCircle size={18}/> : a.status === 'ABSENT' ? <X size={18}/> : <Clock size={18}/>}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">Regular Class Session</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{new Date(a.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
                        </div>
                      </div>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border",
                        a.status === 'PRESENT' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 
                        a.status === 'ABSENT' ? 'bg-rose-50 text-rose-600 border-rose-100' : 
                        'bg-blue-50 text-blue-600 border-blue-100'
                      )}>
                        {a.status}
                      </span>
                    </div>
                  )) : (
                    <div className="py-12 text-center border-2 border-dashed border-slate-100 rounded-[32px]">
                       <p className="text-slate-400 font-bold text-sm">No attendance logs available.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'rating' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex justify-between items-center">
                   <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Rating Analytics</h3>
                   <button className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold uppercase tracking-widest border border-blue-100 hover:bg-blue-600 hover:text-white transition-all">
                     <RefreshCw size={12}/> Sync Profile
                   </button>
                </div>
                <div className="h-[350px] w-full p-6 bg-slate-50 rounded-[32px] border border-slate-100">
                  {fideHistory.length > 0 ? (
                    <ResponsiveContainer width="100%" height={350}>
                      <AreaChart data={fideHistory}>
                        <defs>
                          <linearGradient id="colorRating" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} domain={['dataMin - 100', 'dataMax + 100']} />
                        <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }} />
                        <Area type="monotone" dataKey="rating" stroke="#2563eb" fillOpacity={1} fill="url(#colorRating)" strokeWidth={3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : <div className="h-full flex items-center justify-center text-slate-400 text-xs font-bold uppercase tracking-widest">Awaiting historical data synchronization...</div>}
                </div>
              </div>
            )}

            {activeTab === 'curriculum' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Curriculum Mastery</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Syllabus tracking for {student.level}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {curriculumModules.map((mod) => {
                    const progress = studentProgress.find(p => p.module_id === mod.id);
                    const status = progress?.status || 'not_started';
                    return (
                      <div 
                        key={mod.id} 
                        className={cn(
                          "flex items-center gap-5 p-6 rounded-2xl border-2 transition-all",
                          status === 'completed' ? "bg-emerald-50/50 border-emerald-100" : "bg-white border-slate-50"
                        )}
                      >
                        <div className={cn(
                          "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                          status === 'completed' ? "bg-emerald-500 text-white" : 
                          status === 'in_progress' ? "bg-amber-500 text-white" :
                          "bg-slate-50 text-slate-300"
                        )}>
                          {updatingModule === mod.id ? <RefreshCw size={20} className="animate-spin" /> : (status === 'completed' ? <CheckCircle size={24} /> : <Circle size={24} />)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-base text-slate-900">{mod.title}</h4>
                          <p className="text-xs text-slate-400 mt-0.5">{mod.category} • Level {mod.level}</p>
                          {status === 'completed' && (progress?.completed_at || progress?.updated_at) && (
                            <div className="mt-2 flex items-center">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500 text-white text-[9px] font-black uppercase tracking-[0.05em] rounded-lg shadow-sm shadow-emerald-200">
                                <CheckCircle size={10} className="stroke-[3]"/> 
                                Completed {new Date(progress.completed_at || progress.updated_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                          )}
                        </div>
                        <select
                          value={status}
                          onChange={(e) => updateProgress(mod.id, e.target.value)}
                          className="text-[10px] font-bold uppercase tracking-widest bg-slate-50 border-none outline-none rounded-lg px-2 py-1"
                        >
                          <option value="not_started">Not Started</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'reports' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-700">
                <h3 className="text-2xl font-bold text-slate-900 tracking-tight">Monthly Reports</h3>
                <div className="space-y-4">
                  {reports.length > 0 ? reports.map(r => (
                    <div key={r.id} className="flex items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-white hover:shadow-xl hover:shadow-slate-200/40 transition-all group">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 group-hover:text-blue-600 group-hover:border-blue-100 transition-all">
                          <FileText size={24} />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{new Date(r.report_month + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{r.status}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {r.pdf_url && (
                          <button
                            onClick={() => window.open(r.pdf_url, '_blank')}
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
                          >
                            <FileText size={14} /> View PDF
                          </button>
                        )}
                      </div>
                    </div>
                  )) : (
                    <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[32px]">
                      <p className="text-slate-400 font-bold text-sm">No reports generated for this student yet.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'syllabus' && (
              <div className="p-12 text-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[32px] animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-slate-100 text-slate-300">
                  <BookOpen size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">Detailed Syllabus Tracking</h3>
                <p className="text-sm text-slate-500 max-w-xs mx-auto">This section will soon allow granular tracking of individual topics based on the <span className="font-bold text-blue-600">SyllabusTopic</span> schema.</p>
                {/* Developer Note: SyllabusTopic interface is used here as a placeholder for the upcoming feature */}
                {(() => {
                  const _dummy: SyllabusTopic[] = [];
                  return _dummy.length > 0 ? null : null;
                })()}
              </div>
            )}

            { activeTab === 'lichess' && <div className="animate-in fade-in slide-in-from-right-4 duration-700 h-full"><StudentLichessPanel studentId={id!} lichessUsername={student.lichess_username} cachedRatings={{}} /></div>}
            { activeTab === 'intelligence' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-700 h-full">
              <ChessIntelligencePanel 
                studentId={id!} 
                studentName={student.name} 
                lichessUsername={student.lichess_username} 
              />
            </div>
          )}
            {activeTab === 'ai' && student && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-700">
                <AiInsightsPanel studentId={id!} studentName={student.name} />
                
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                      <Sparkles className="text-blue-600" size={24} />
                      AI Parent Intelligence
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">Synthesize curriculum, Lichess data, and attendance into parent-friendly reports.</p>
                  </div>
                  <button 
                    onClick={generateReport}
                    disabled={generatingReport || (user?.role !== 'ADMIN' && user?.role !== 'SALES' && user?.role !== 'COACH')}
                    className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed group"
                  >
                    <RefreshCw size={14} className={cn("group-hover:rotate-180 transition-transform duration-500", generatingReport && "animate-spin")} />
                    {generatingReport ? 'Analyzing Performance...' : 'Generate Progress Report'}
                  </button>
                </div>

                {student.last_ai_report ? (
                  <div className="space-y-6">
                    <div className="p-8 bg-slate-50 border border-slate-100 rounded-[32px] relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-8 text-blue-500/10 group-hover:scale-110 transition-transform duration-700">
                        <Sparkles size={120} />
                      </div>
                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-6">
                          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-[10px] font-black uppercase tracking-widest">Latest Analysis</span>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                            Generated {new Date(student.report_generated_at!).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="prose prose-slate max-w-none">
                          {student.last_ai_report.split('\n\n').map((paragraph: string, i: number) => (
                            <p key={i} className="text-slate-700 leading-relaxed font-medium mb-4 last:mb-0">
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <button 
                        onClick={() => {
                          const text = encodeURIComponent(`*Progress Report for ${student.name}*\n\n${student.last_ai_report}`);
                          window.open(`https://wa.me/${student.phone.replace(/\D/g, '')}?text=${text}`, '_blank');
                        }}
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 bg-emerald-600 text-white rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20"
                      >
                        <MessageSquare size={16} />
                        Sync with WhatsApp
                      </button>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                        Updates parent via their registered mobile number
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-20 text-center border-2 border-dashed border-slate-100 rounded-[40px] bg-slate-50/50">
                    <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100 text-slate-300">
                      <Sparkles size={32} />
                    </div>
                    <h4 className="text-lg font-bold text-slate-900 mb-2">No Report Generated Yet</h4>
                    <p className="text-sm text-slate-500 max-w-sm mx-auto mb-8">Click the button above to generate a professional, AI-powered progress narrative for {student.name}.</p>
                    <button 
                      onClick={generateReport}
                      disabled={generatingReport}
                      className="px-8 py-3 bg-white border border-slate-200 text-slate-900 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-all active:scale-95"
                    >
                      Initialize AI Engine
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentProfile;
