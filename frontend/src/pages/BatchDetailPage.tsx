import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, X, Users, Calendar, BookOpen, Loader2, 
  CheckCircle, Download, Check, Plus, Trash2 
} from 'lucide-react';
import { fetchWithAuth, API_URL } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

interface Student {
  id: string;
  name: string;
  level?: string;
  age?: number;
  total_sessions?: number;
  sessions_used?: number;
  sessions_remaining?: number | null;
  session_status?: 'NO_PACKAGE' | 'EXHAUSTED' | 'LOW' | 'ACTIVE';
  batch_id?: string | null;
}

interface UnassignedStudent {
  id: string;
  name: string;
  level?: string;
}

const STATUS_CONFIG = {
  PRESENT: { label: 'Present', color: 'emerald', icon: Check },
  ABSENT:  { label: 'Absent',  color: 'red',     icon: X },
  EXCUSED: { label: 'Excused', color: 'blue',    icon: Users },
} as const;

// Enroll Modal helper
interface EnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  unassignedStudents: UnassignedStudent[];
  onEnroll: (id: string) => void;
}

const EnrollModal: React.FC<EnrollModalProps> = ({ isOpen, onClose, unassignedStudents, onEnroll }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col border border-slate-100">
        <div className="px-8 py-6 bg-blue-600 flex justify-between items-center text-white shrink-0">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">Add Student</h3>
            <p className="text-[10px] text-blue-200 font-bold tracking-[0.2em] uppercase mt-0.5">Students without Batch</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={20} /></button>
        </div>
        <div className="p-6 max-h-96 overflow-y-auto space-y-3">
          {unassignedStudents.length === 0 ? (
            <div className="text-center py-16">
              <CheckCircle className="mx-auto text-emerald-300 mb-4" size={48} />
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em]">All Students Assigned</p>
            </div>
          ) : (
            unassignedStudents.map((student: UnassignedStudent) => (
              <div key={student.id} className="flex items-center justify-between p-4 bg-slate-50/50 rounded-[1.5rem] border border-slate-100">
                <div>
                  <p className="font-bold text-slate-900 text-sm tracking-tight">{student.name}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">{student.level || 'Beginner'}</p>
                </div>
                <button onClick={() => onEnroll(student.id)}
                  className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-black transition-all active:scale-95 shadow-lg shadow-slate-900/10">
                  Add to Batch
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const BatchDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [batch, setBatch] = useState<any>(null);
  const [members, setMembers] = useState<Student[]>([]);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [completedTopics, setCompletedTopics] = useState<any[]>([]);
  
  const [loadingBatch, setLoadingBatch] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [loadingSyllabus, setLoadingSyllabus] = useState(false);

  const [activeTab, setActiveTab] = useState<'members' | 'attendance' | 'syllabus'>('members');
  
  // Attendance page state
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [localAttendance, setLocalAttendance] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'EXCUSED'>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  
  // Export date range
  const [exportStartDate, setExportStartDate] = useState<string>('');
  const [exportEndDate, setExportEndDate] = useState<string>('');
  const [exporting, setExporting] = useState(false);

  // Enroll state
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [unassignedStudents, setUnassignedStudents] = useState<UnassignedStudent[]>([]);

  const fetchBatchDetails = useCallback(async () => {
    if (!id) return;
    try {
      setLoadingBatch(true);
      const data = await fetchWithAuth(`/batches/${id}`);
      setBatch(data);
    } catch (e: any) {
      toast(e.message || 'Failed to load batch info', 'error');
    } finally {
      setLoadingBatch(false);
    }
  }, [id, toast]);

  const fetchBatchMembers = useCallback(async () => {
    if (!id) return;
    try {
      setLoadingMembers(true);
      const data = await fetchWithAuth(`/batches/${id}/members`);
      setMembers(data || []);
    } catch (e: any) {
      toast(e.message || 'Failed to load batch members', 'error');
    } finally {
      setLoadingMembers(false);
    }
  }, [id, toast]);

  useEffect(() => {
    fetchBatchDetails();
    fetchBatchMembers();
  }, [fetchBatchDetails, fetchBatchMembers]);

  const handleExport = async () => {
    if (!batch) return;
    try {
      setExporting(true);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || localStorage.getItem('staff_token');
      let academyId = session?.user?.user_metadata?.academy_id;

      if (!session && token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          academyId = payload.academyId;
        } catch (e) {
          console.warn('Could not parse staff token', e);
        }
      }

      const params = new URLSearchParams();
      params.append('batch_id', batch.id);
      if (exportStartDate) params.append('start_date', exportStartDate);
      if (exportEndDate) params.append('end_date', exportEndDate);

      const response = await fetch(`${API_URL}/attendance/export?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-academy-id': academyId || ''
        }
      });

      if (!response.ok) throw new Error('Export failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_${batch.name.replace(/\s+/g, '_')}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast('Attendance report downloaded successfully', 'success');
    } catch (err: any) {
      toast(err.message || 'Failed to export', 'error');
    } finally {
      setExporting(false);
    }
  };

  const loadSyllabusData = async () => {
    if (!batch) return;
    try {
      setLoadingSyllabus(true);
      const [curriculumData, batchProgress] = await Promise.all([
        fetchWithAuth(`/syllabus`),
        fetchWithAuth(`/batches/${batch.id}/syllabus`)
      ]);
      const levelTopics = (curriculumData || []).filter((t: any) => t.level === batch.level);
      setCurriculum(levelTopics);
      setCompletedTopics(batchProgress || []);
    } catch (e: any) { 
      toast(e.message, 'error'); 
    } finally { 
      setLoadingSyllabus(false); 
    }
  };

  useEffect(() => {
    if (activeTab === 'syllabus') {
      loadSyllabusData();
    }
  }, [activeTab, batch]);

  const loadAttendanceForDate = async () => {
    if (!batch || !attendanceDate) return;
    try {
      const data = await fetchWithAuth(`/attendance?batch_id=${batch.id}&date=${attendanceDate}`);
      const mapping: Record<string, any> = {};
      (data || []).forEach((record: any) => {
        mapping[record.student_id] = record.status;
      });
      
      // Default students with no attendance record to 'PRESENT'
      members.forEach(m => {
        if (!mapping[m.id]) {
          mapping[m.id] = 'PRESENT';
        }
      });
      
      setLocalAttendance(mapping);
    } catch (e: any) { 
      console.error('Failed to load attendance', e); 
    }
  };

  useEffect(() => {
    if (activeTab === 'attendance' && batch) {
      loadAttendanceForDate();
    }
  }, [activeTab, attendanceDate, batch, members]);

  const handleSaveAttendance = async () => {
    if (!batch || !attendanceDate) return;
    try {
      setSavingAttendance(true);
      const records = members.map(m => ({
        student_id: m.id,
        batch_id: batch.id,
        date: attendanceDate,
        status: localAttendance[m.id] || 'PRESENT'
      }));

      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ attendances: records })
      });
      
      toast('Attendance saved successfully', 'success');
      loadAttendanceForDate();
    } catch (e: any) { 
      toast(e.message, 'error'); 
    } finally { 
      setSavingAttendance(false); 
    }
  };

  const handleToggleSyllabus = async (topicTitle: string) => {
    const existing = completedTopics.find((t: any) => t.topic === topicTitle);
    try {
      if (existing) {
        await fetchWithAuth(`/batches/syllabus/${existing.id}`, { method: 'DELETE' });
      } else {
        await fetchWithAuth(`/batches/${batch.id}/syllabus`, {
          method: 'POST', 
          body: JSON.stringify({ topic: topicTitle })
        });
      }
      loadSyllabusData();
    } catch (e: any) { 
      toast(e.message, 'error'); 
    }
  };

  const handleOpenEnroll = async () => {
    try {
      const all: Student[] = await fetchWithAuth('/students');
      setUnassignedStudents((all || []).filter(s => !s.batch_id));
      setIsEnrollOpen(true);
    } catch { 
      toast('Student database load failed', 'error'); 
    }
  };

  const handleEnrollStudent = async (studentId: string) => {
    if (!batch) return;
    try {
      await fetchWithAuth(`/students/${studentId}`, {
        method: 'PUT', 
        body: JSON.stringify({ batch_id: batch.id })
      });
      toast('Student added to batch', 'success');
      fetchBatchMembers();
      setUnassignedStudents(prev => prev.filter(s => s.id !== studentId));
    } catch (err: any) { 
      toast(err.message || 'Operation failed', 'error'); 
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    if (!batch) return;
    if (!confirm('Are you sure you want to remove this student from the batch?')) return;
    try {
      await fetchWithAuth(`/students/${studentId}/batch`, { 
        method: 'PUT', 
        body: JSON.stringify({ batch_id: null }) 
      });
      toast('Student removed from batch', 'success');
      fetchBatchMembers();
    } catch (err: any) { 
      toast(err.message || 'Operation failed', 'error'); 
    }
  };

  const toggleStatus = (studentId: string) => {
    const currentStatus = localAttendance[studentId] || 'PRESENT';
    const newStatus = currentStatus === 'PRESENT' ? 'ABSENT' : 'PRESENT';
    setLocalAttendance(prev => ({ ...prev, [studentId]: newStatus }));
  };

  if (loadingBatch) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-bold text-slate-800">Batch Not Found</h2>
        <button onClick={() => navigate('/batches')} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl">
          Back to Directory
        </button>
      </div>
    );
  }

  const presentCount  = members.filter(m => (localAttendance[m.id] || 'PRESENT') === 'PRESENT').length;
  const absentCount   = members.filter(m => (localAttendance[m.id] || 'PRESENT') === 'ABSENT').length;

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/40 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="flex items-center gap-4 relative z-10">
          <button 
            onClick={() => navigate('/batches')}
            className="p-3 hover:bg-slate-50 border border-slate-100 rounded-2xl text-slate-500 hover:text-slate-900 transition-all shadow-sm"
            title="Back to Batches"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{batch.name}</h1>
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-bold uppercase tracking-widest">
                {batch.level}
              </span>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              Batch Management Center
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3 py-1 shadow-sm">
            <div className="flex flex-col">
              <span className="text-[7px] font-bold text-slate-400 uppercase leading-none mb-1">Export Start</span>
              <input 
                type="date" 
                value={exportStartDate} 
                onChange={e => setExportStartDate(e.target.value)}
                className="text-[10px] font-bold text-slate-700 outline-none bg-transparent"
              />
            </div>
            <div className="w-px h-6 bg-slate-100" />
            <div className="flex flex-col">
              <span className="text-[7px] font-bold text-slate-400 uppercase leading-none mb-1">Export End</span>
              <input 
                type="date" 
                value={exportEndDate} 
                onChange={e => setExportEndDate(e.target.value)}
                className="text-[10px] font-bold text-slate-700 outline-none bg-transparent"
              />
            </div>
            <button
              onClick={handleExport}
              disabled={exporting}
              className="ml-1 p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all disabled:opacity-50"
              title="Export Range to Excel"
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Layout */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="flex border-b border-slate-100 px-6 bg-slate-50/20">
          {[
            { id: 'members', label: 'Members', icon: Users, color: 'text-blue-600' },
            { id: 'attendance', label: 'Attendance', icon: Calendar, color: 'text-emerald-600' },
            { id: 'syllabus', label: 'Syllabus', icon: BookOpen, color: 'text-indigo-600' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-2 px-5 py-4 text-xs font-bold uppercase tracking-widest transition-all border-b-2",
                activeTab === tab.id 
                  ? `${tab.color} border-current bg-white` 
                  : "text-slate-400 border-transparent hover:text-slate-600"
              )}
            >
              <tab.icon size={15} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Panel Content */}
        <div className="p-6 min-h-[400px]">
          {activeTab === 'members' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-900">Enrolled Students ({members.length})</h3>
                <button 
                  onClick={handleOpenEnroll} 
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-sm hover:scale-[1.01] active:scale-[0.99]"
                >
                  <Plus size={14} /> Enroll Student
                </button>
              </div>

              {loadingMembers ? (
                <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-slate-300" /></div>
              ) : members.length === 0 ? (
                <div className="text-center py-20 bg-slate-50/50 border border-dashed border-slate-200 rounded-3xl">
                  <Users size={32} className="mx-auto text-slate-300 mb-4" />
                  <p className="text-sm text-slate-400 italic">No students in this batch.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {members.map(member => (
                    <div key={member.id} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-200 flex items-center justify-between group hover:shadow-sm transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">{member.name}</p>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{member.level || 'Beginner'}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => handleRemoveStudent(member.id)}
                        className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                        title="Remove Student"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="space-y-6">
              {/* Daily Attendance Controls Panel */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-200">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Session Date</span>
                    <input 
                      type="date" 
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 uppercase mt-2">
                    <span className="text-emerald-600">{presentCount} Present</span>
                    <span>•</span>
                    <span className="text-rose-600">{absentCount} Absent</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button 
                    onClick={handleSaveAttendance}
                    disabled={savingAttendance || members.length === 0}
                    className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 disabled:opacity-50 shadow-sm"
                  >
                    {savingAttendance ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                    Save Attendance
                  </button>
                </div>
              </div>

              {/* Bulk Actions row */}
              <div className="py-2 flex items-center justify-between border-b border-slate-100 gap-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Actions</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setLocalAttendance(Object.fromEntries(members.map(s => [s.id, 'PRESENT'])));
                      toast('Marked all students as Present', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold transition-all hover:bg-emerald-100 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Check size={12} className="stroke-[3]" />
                    Mark All Present
                  </button>
                  <button
                    onClick={() => {
                      setLocalAttendance(Object.fromEntries(members.map(s => [s.id, 'ABSENT'])));
                      toast('Marked all students as Absent', 'error');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[10px] font-bold transition-all hover:bg-rose-100 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <X size={12} className="stroke-[3]" />
                    Mark All Absent
                  </button>
                </div>
              </div>

              {/* Student Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {members.map(member => {
                  const status = localAttendance[member.id] || 'PRESENT';
                  return (
                    <div 
                      key={member.id} 
                      onClick={() => toggleStatus(member.id)}
                      className={cn(
                        "flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer select-none hover:scale-[1.01] hover:shadow-sm",
                        status === 'PRESENT' 
                          ? 'bg-emerald-50/20 border-emerald-100 hover:border-emerald-200' 
                          : status === 'ABSENT'
                          ? 'bg-rose-50/20 border-rose-100 hover:border-rose-200'
                          : 'bg-blue-50/20 border-blue-100 hover:border-blue-200'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm transition-all shadow-sm",
                          status === 'PRESENT' ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-200' :
                          status === 'ABSENT' ? 'bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-200' :
                          'bg-gradient-to-br from-blue-400 to-blue-600'
                        )}>
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm leading-tight">{member.name}</p>
                          <p className="text-[10px] font-semibold text-slate-400 mt-1 uppercase tracking-wide">
                            Sessions: {member.sessions_used || 0} / {member.total_sessions || '∞'}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-1 items-center" onClick={(e) => e.stopPropagation()}>
                        {(['PRESENT', 'ABSENT', 'EXCUSED'] as const).map(s => {
                          const cfg = STATUS_CONFIG[s];
                          const Icon = cfg.icon;
                          const isActive = status === s;
                          return (
                            <button
                              key={s}
                              onClick={() => setLocalAttendance(prev => ({ ...prev, [member.id]: s }))}
                              title={cfg.label}
                              className={cn(
                                "w-8 h-8 rounded-xl flex items-center justify-center transition-all",
                                isActive
                                  ? s === 'PRESENT' ? 'bg-emerald-500 text-white shadow-md shadow-emerald-100'
                                    : s === 'ABSENT'  ? 'bg-red-500 text-white shadow-md shadow-red-100'
                                    :                   'bg-blue-500 text-white shadow-md shadow-blue-100'
                                  : 'bg-white border border-slate-200 text-slate-300 hover:border-slate-300'
                              )}
                            >
                              <Icon size={13} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'syllabus' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Level Curriculum: {batch.level}</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Official topics for this level</p>
              </div>

              {loadingSyllabus ? (
                <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-slate-300" /></div>
              ) : curriculum.length === 0 ? (
                <div className="bg-slate-50/50 p-10 rounded-3xl border border-dashed border-slate-200 text-center">
                  <BookOpen size={32} className="mx-auto text-slate-200 mb-4" />
                  <p className="text-sm text-slate-400 italic">No official curriculum topics defined for the "{batch.level}" level yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {curriculum.map((topic: any) => {
                    const progress = completedTopics.find((t: any) => t.topic === topic.title);
                    const isCompleted = !!progress;

                    return (
                      <div key={topic.id} className={cn(
                        "p-5 rounded-3xl border transition-all flex items-center justify-between",
                        isCompleted ? "bg-emerald-50/20 border-emerald-100" : "bg-white border-slate-100 shadow-sm"
                      )}>
                        <div className="flex items-center gap-4">
                          <button 
                            onClick={() => handleToggleSyllabus(topic.title)}
                            className={cn(
                              "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                              isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-200 hover:border-blue-500"
                            )}
                          >
                            {isCompleted && <Check size={12} className="stroke-[3]" />}
                          </button>
                          <div>
                            <p className={cn("text-sm font-bold tracking-tight text-slate-800", isCompleted && "text-slate-400 line-through")}>
                              {topic.title}
                            </p>
                            {topic.description && (
                              <p className="text-[10px] text-slate-400 font-medium mt-0.5">{topic.description}</p>
                            )}
                            {isCompleted && progress.completed_at && (
                              <p className="text-[8px] font-bold text-emerald-600 uppercase tracking-[0.1em] mt-1.5 flex items-center gap-2">
                                <span className="bg-emerald-100 px-2 py-0.5 rounded-lg">Done by {progress.completed_by_name || 'Staff'}</span>
                                <span className="text-slate-400 font-bold">•</span>
                                <span className="text-slate-400 font-bold">{new Date(progress.completed_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <EnrollModal 
        isOpen={isEnrollOpen}
        onClose={() => setIsEnrollOpen(false)}
        unassignedStudents={unassignedStudents}
        onEnroll={handleEnrollStudent}
      />
    </div>
  );
};

export default BatchDetailPage;
