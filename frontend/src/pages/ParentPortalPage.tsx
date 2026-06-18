import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard, Calendar, TrendingUp,
  Clock, Loader2, AlertCircle, LogOut,
  Sparkles, BarChart, Brain, ChevronRight, FileText,
  CheckCircle, XCircle, BookOpen
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import QueryModal from '../components/QueryModal';
import { ImageWithLoader } from '../components/ImageWithLoader';


// ── Types ──────────────────────────────────────────────────────────────────
interface Student {
  id: string; name: string; level: string; rating: number;
  batches?: { name: string } | null;
  coaches?: { name: string } | null;
}
interface Payment { id: string; amount: number; status: string; due_date?: string; description?: string; }
interface AttendanceRecord { id: string; status: string; date: string; }
interface Assignment { 
  id: string; 
  title: string; 
  assignment_type: string; 
  due_date?: string; 
  is_published: boolean;
  description?: string;
  resource_url?: string;
  pgn_content?: string;
}
interface AssignmentCompletion { assignment_id: string; student_id: string; }
interface StudentReport {
  id: string;
  generated_at: string;
  content: {
    summary: string;
    technical_analysis: { tactics: string; endgame: string; opening: string; };
    behavioral_insights: string;
    key_strengths: string[];
    areas_for_growth: string[];
    coach_notes: string;
    recommendations: string[];
    next_milestone: string;
  };
}

const ParentPortalPage: React.FC = () => {
  const { user, signOut } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [completions, setCompletions] = useState<AssignmentCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const [activeStudent, setActiveStudent] = useState<string | null>(null);
  const [showQueryModal, setShowQueryModal] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [reports, setReports] = useState<StudentReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<StudentReport | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); 
    setError(null);
    try {
      const [s, p, a, asgn, c] = await Promise.all([
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/payments').catch(() => []),
        fetchWithAuth('/attendance/all').catch(() => []),
        fetchWithAuth('/assignments').catch(() => []),
        fetchWithAuth('/assignments/completions/all').catch(() => []), 
      ]);
      const studs: Student[] = (s || []).filter((st: { parent_user_id: string }) => st.parent_user_id === user?.id);
      setStudents(studs);
      setPayments(p || []);
      setAttendance(a || []);
      setAssignments(asgn || []);
      setCompletions(c || []);
      if (studs.length > 0) setActiveStudent(studs[0].id);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load';
      setError(msg);
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const loadReports = useCallback(async () => {
    if (!activeStudent) return;
    setLoadingReports(true);
    try {
      const data = await fetchWithAuth(`/ai/reports/${activeStudent}`);
      setReports(data || []);
      if (data && data.length > 0) setSelectedReport(data[0]);
    } catch (err) {
      console.error('Failed to load reports', err);
    } finally {
      setLoadingReports(false);
    }
  }, [activeStudent]);

  useEffect(() => {
    if (activeStudent) loadReports();
  }, [activeStudent, loadReports]);

  const student = students.find(s => s.id === activeStudent);
  const studentPayments = payments.filter(p => (p as unknown as Record<string, string>).student_id === activeStudent);
  const studentAttendance = attendance.filter(a => (a as unknown as Record<string, string>).student_id === activeStudent);
  // const pendingPayments = studentPayments.filter(p => p.status !== 'COMPLETED');
  const presentCount = studentAttendance.filter(a => a.status === 'PRESENT').length;
  const attendanceRate = studentAttendance.length > 0
    ? Math.round((presentCount / studentAttendance.length) * 100)
    : null;

  const toggleAssignment = async (asgnId: string) => {
    if (!activeStudent) return;
    const isDone = completions.some(c => c.assignment_id === asgnId && c.student_id === activeStudent);
    try {
      if (isDone) {
        await fetchWithAuth(`/assignments/${asgnId}/complete/${activeStudent}`, { method: 'DELETE' });
        setCompletions(prev => prev.filter(c => !(c.assignment_id === asgnId && c.student_id === activeStudent)));
      } else {
        await fetchWithAuth(`/assignments/${asgnId}/complete/${activeStudent}`, { method: 'POST', body: JSON.stringify({}) });
        setCompletions(prev => [...prev, { assignment_id: asgnId, student_id: activeStudent }]);
      }
      toast(isDone ? 'Assignment marked as pending' : 'Assignment marked as completed!', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Operation failed', 'error');
    }
  };

  const handlePayment = async (paymentId: string) => {
    try {
      setPayingId(paymentId);
      const { url } = await fetchWithAuth('/stripe/checkout', {
        method: 'POST',
        body: JSON.stringify({ payment_id: paymentId })
      });
      if (url) {
        window.location.href = url;
      } else {
        throw new Error('Could not generate payment link');
      }
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Payment initiation failed', 'error');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 shadow-sm px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-base shadow">
            ♟
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-base leading-tight">Parent Portal</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Academy Portal</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 font-medium hidden sm:block">{user?.email}</span>
          <button onClick={() => signOut()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-all">
            <LogOut size={14} />Sign out
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={28} className="animate-spin text-slate-300" />
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-sm font-bold">
            <AlertCircle size={16} />{error}
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 p-12 text-center">
            <ImageWithLoader
              src="/illustrations/empty_students_illustration_1777697196657.png"
              alt="No Students"
              className="w-48 h-48 mx-auto mb-3 opacity-60"
              containerClassName="w-48 h-48 mx-auto mb-3"
              spinnerClassName="text-blue-500 w-6 h-6"
              fallbackTemplate={<div className="w-48 h-48 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-300 mx-auto mb-3"><BookOpen size={32} /></div>}
            />
            <p className="font-bold text-slate-400">No students found under your account.</p>
            <p className="text-xs text-slate-300 mt-1">Contact the academy to link your child's profile.</p>
          </div>
        ) : (
          <>
            {/* Student Selector */}
            {students.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {students.map(s => (
                  <button key={s.id} onClick={() => setActiveStudent(s.id)}
                    className={cn('flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition-all',
                      activeStudent === s.id ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300')}>
                    {s.name}
                  </button>
                ))}
              </div>
            )}

            {student && (
              <div className="space-y-5">
                {/* Student Card */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden">
                  <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                      {student.name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-white">{student.name}</h2>
                      <p className="text-slate-400 text-sm font-medium">
                        {student.batches?.name || 'No batch'} • {student.coaches?.name ? `Coach: ${student.coaches.name}` : 'No coach'}
                      </p>
                    </div>
                    <div className="ml-auto text-right">
                      <p className="text-white font-bold text-2xl">{student.level || '—'}</p>
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Level</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 divide-x divide-slate-100 p-0">
                    <div className="p-5 text-center">
                      <p className="text-xl font-bold text-slate-900">{student.level}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Level</p>
                    </div>
                    <div className="p-5 text-center">
                      <p className="text-xl font-bold text-slate-900">{attendanceRate !== null ? `${attendanceRate}%` : '—'}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Attendance</p>
                    </div>
                    <div className="p-5 text-center">
                      <button 
                        onClick={() => setShowQueryModal(true)}
                        className="text-blue-600 hover:text-blue-700 transition-all"
                      >
                        <p className="text-xl font-bold">Raise</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Query</p>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Recent Attendance */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Calendar size={16} className="text-blue-600" />
                      <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest">Attendance</h3>
                    </div>
                    {studentAttendance.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium text-center py-6">No records yet</p>
                    ) : (
                      <div className="space-y-2">
                        {studentAttendance.slice(-8).reverse().map(a => {
                          const present = a.status === 'PRESENT';
                          return (
                            <div key={a.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                              <span className="text-sm font-medium text-slate-700">
                                {a.date ? new Date(a.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'}
                              </span>
                              <span className={cn('flex items-center gap-1 text-xs font-bold', present ? 'text-emerald-600' : 'text-red-500')}>
                                {present ? <><CheckCircle size={12} />Present</> : <><XCircle size={12} />Absent</>}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Pending Payments */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <CreditCard size={16} className="text-blue-600" />
                      <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest">Payments</h3>
                    </div>
                    {studentPayments.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium text-center py-6">No payment records</p>
                    ) : (
                      <div className="space-y-2">
                        {studentPayments.slice(-6).reverse().map(p => (
                          <div key={p.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                            <div>
                              <p className="text-sm font-medium text-slate-700">{p.description || 'Monthly fee'}</p>
                              {p.due_date && <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5"><Clock size={9} />Due {new Date(p.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-slate-900">₹{Number(p.amount).toLocaleString('en-IN')}</p>
                              <span className={cn('text-[10px] font-bold uppercase', p.status === 'COMPLETED' ? 'text-emerald-600' : p.status === 'OVERDUE' ? 'text-red-600' : 'text-amber-600')}>
                                {p.status === 'COMPLETED' ? 'Paid' : p.status === 'OVERDUE' ? 'Overdue' : 'Pending'}
                              </span>
                              {p.status !== 'COMPLETED' && (
                                <button 
                                  onClick={() => handlePayment(p.id)}
                                  disabled={payingId === p.id}
                                  className="ml-2 px-3 py-1.5 bg-violet-600 text-white text-[10px] font-bold rounded-xl uppercase hover:bg-violet-700 shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
                                >
                                  {payingId === p.id ? <Loader2 size={12} className="animate-spin" /> : 'Pay Online'}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Assignments */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 md:col-span-2">
                    <div className="flex items-center gap-2 mb-4">
                      <BookOpen size={16} className="text-blue-600" />
                      <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest">Recent Assignments</h3>
                    </div>
                    {assignments.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium text-center py-6">No assignments yet</p>
                    ) : (
                      <div className="space-y-3">
                        {assignments.slice(0, 8).map(a => {
                          const isDone = completions.some(c => c.assignment_id === a.id && c.student_id === activeStudent);
                          return (
                            <div key={a.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col sm:flex-row sm:items-center gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-bold text-slate-900">{a.title}</p>
                                  <span className="text-[9px] px-1.5 py-0.5 bg-blue-100 text-blue-600 font-bold rounded uppercase">{a.assignment_type}</span>
                                </div>
                                {a.description && <p className="text-xs text-slate-500 mt-1 line-clamp-1">{a.description}</p>}
                                {a.due_date && (
                                  <p className="text-[10px] text-amber-600 font-bold mt-1 flex items-center gap-1">
                                    <Clock size={10} />Due {new Date(a.due_date).toLocaleDateString()}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                {a.resource_url && (
                                  <a href={a.resource_url} target="_blank" rel="noopener noreferrer"
                                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-blue-600 hover:border-blue-300 transition-all">
                                    View Resource
                                  </a>
                                )}
                                <button onClick={() => toggleAssignment(a.id)}
                                  className={cn("px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all", 
                                    isDone ? "bg-emerald-500 text-white shadow-md shadow-emerald-100" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100")}>
                                  {isDone ? 'Completed ✓' : 'Mark as Done'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {/* AI Progress Reports */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 md:col-span-2">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-purple-50 rounded-xl">
                          <Sparkles size={16} className="text-purple-600" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm uppercase tracking-widest">AI Progress Reports</h3>
                      </div>
                      <span className="text-[10px] font-bold text-purple-500 bg-purple-50 px-2 py-1 rounded-lg uppercase tracking-wider">
                        Available Bi-Monthly
                      </span>
                    </div>

                    {loadingReports ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 size={24} className="animate-spin text-slate-200" />
                      </div>
                    ) : reports.length === 0 ? (
                      <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        <FileText size={32} className="text-slate-200 mx-auto mb-2" />
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">No reports generated yet</p>
                        <p className="text-[10px] text-slate-300 mt-1">Reports are automatically generated every 15 days.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Report List */}
                        <div className="lg:col-span-1 space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar" data-lenis-prevent>
                          {reports.map(r => (
                            <button
                              key={r.id}
                              onClick={() => setSelectedReport(r)}
                              className={cn(
                                "w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group",
                                selectedReport?.id === r.id 
                                  ? "bg-slate-900 border-slate-900 text-white shadow-lg shadow-slate-200" 
                                  : "bg-white border-slate-100 hover:border-slate-300 text-slate-600"
                              )}
                            >
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">
                                  {new Date(r.generated_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                                </p>
                                <p className="text-xs font-bold mt-0.5">
                                  Report: {new Date(r.generated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                </p>
                              </div>
                              <ChevronRight size={14} className={cn("transition-transform group-hover:translate-x-1", selectedReport?.id === r.id ? "text-purple-400" : "text-slate-300")} />
                            </button>
                          ))}
                        </div>

                        {/* Report Content */}
                        {selectedReport && (
                          <div className="lg:col-span-2 space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="p-5 bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-100 rounded-2xl">
                              <div className="flex items-center gap-2 mb-2">
                                <Brain size={14} className="text-purple-600" />
                                <span className="text-[10px] font-bold text-purple-600 uppercase tracking-widest">Executive Summary</span>
                              </div>
                              <p className="text-sm text-slate-800 font-medium leading-relaxed italic">
                                "{selectedReport.content.summary}"
                              </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="space-y-3">
                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                  <TrendingUp size={12} /> Technical Analysis
                                </h4>
                                <div className="space-y-2">
                                  {[
                                    { label: 'Tactics', val: selectedReport.content.technical_analysis.tactics },
                                    { label: 'Endgame', val: selectedReport.content.technical_analysis.endgame },
                                    { label: 'Opening', val: selectedReport.content.technical_analysis.opening },
                                  ].map(item => (
                                    <div key={item.label} className="p-3 bg-white border border-slate-100 rounded-xl">
                                      <p className="text-[9px] font-bold text-blue-500 uppercase tracking-widest mb-0.5">{item.label}</p>
                                      <p className="text-xs text-slate-600 font-medium">{item.val}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-3">
                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                  <BarChart size={12} /> Behavioral & Growth
                                </h4>
                                <div className="p-3 bg-white border border-slate-100 rounded-xl h-full">
                                  <p className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest mb-1.5">Insights</p>
                                  <p className="text-xs text-slate-600 font-medium mb-3">{selectedReport.content.behavioral_insights}</p>
                                  
                                  <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-widest mb-1.5">Key Strengths</p>
                                  <div className="flex flex-wrap gap-1 mb-3">
                                    {selectedReport.content.key_strengths.map(s => (
                                      <span key={s} className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[9px] font-bold rounded-lg">{s}</span>
                                    ))}
                                  </div>

                                  <p className="text-[9px] font-bold text-rose-500 uppercase tracking-widest mb-1.5">Next Milestone</p>
                                  <p className="text-xs font-bold text-slate-900">{selectedReport.content.next_milestone}</p>
                                </div>
                              </div>
                            </div>

                            <div className="p-4 bg-slate-900 rounded-2xl text-white">
                              <p className="text-[9px] font-bold text-purple-400 uppercase tracking-widest mb-1">Coach Synthesis</p>
                              <p className="text-xs font-medium opacity-80">{selectedReport.content.coach_notes}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {showQueryModal && activeStudent && (
              <QueryModal 
                studentId={activeStudent} 
                studentName={student?.name || 'Student'} 
                onClose={() => setShowQueryModal(false)} 
              />
            )}
          </>
        )}
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.2); }
      `}</style>
    </div>
  );
};

export default ParentPortalPage;
