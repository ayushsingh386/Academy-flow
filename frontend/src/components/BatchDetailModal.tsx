import React, { useState, useEffect } from 'react';
import { X, Users, Calendar, BookOpen, Loader2, CheckCircle, Download } from 'lucide-react';
import { fetchWithAuth, API_URL } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

interface BatchDetailModalProps {
  batch: any;
  members: any[];
  onClose: () => void;
  onEnroll: () => void;
  onRemoveStudent: (id: string) => void;
}

const BatchDetailModal: React.FC<BatchDetailModalProps & { academy?: any }> = ({ batch, members, onClose, onEnroll, onRemoveStudent, academy }) => {
  const [activeTab, setActiveTab] = useState<'members' | 'attendance' | 'syllabus'>('members');
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [completedTopics, setCompletedTopics] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Inline Attendance State
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [localAttendance, setLocalAttendance] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'EXCUSED'>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStartDate, setExportStartDate] = useState<string>('');
  const [exportEndDate, setExportEndDate] = useState<string>('');

  const { toast } = useToast();

  const handleExport = async () => {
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
      
      toast('Attendance report downloaded', 'success');
    } catch (err: any) {
      toast(err.message || 'Failed to export', 'error');
    } finally {
      setExporting(false);
    }
  };

  const loadSyllabusData = async () => {
    if (!batch) return;
    try {
      setLoading(true);
      // Fetch both curriculum and batch progress
      const [curriculumData, batchProgress] = await Promise.all([
        fetchWithAuth(`/syllabus`),
        fetchWithAuth(`/batches/${batch.id}/syllabus`)
      ]);
      
      // Filter curriculum by batch level
      const levelTopics = (curriculumData || []).filter((t: any) => t.level === batch.level);
      setCurriculum(levelTopics);
      setCompletedTopics(batchProgress || []);
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (activeTab === 'syllabus') loadSyllabusData();
  }, [activeTab]);

  const loadAttendanceForDate = async () => {
    if (!batch || !attendanceDate) return;
    try {
      const data = await fetchWithAuth(`/attendance?batch_id=${batch.id}&date=${attendanceDate}`);
      const mapping: Record<string, any> = {};
      (data || []).forEach((record: any) => {
        mapping[record.student_id] = record.status;
      });
      setLocalAttendance(mapping);
    } catch (e: any) { console.error('Failed to load attendance', e); }
  };

  useEffect(() => {
    if (activeTab === 'attendance') loadAttendanceForDate();
  }, [activeTab, attendanceDate]);

  const handleSaveAttendance = async () => {
    if (!batch || !attendanceDate) return;
    try {
      setSavingAttendance(true);
      const records = members.map(m => ({
        student_id: m.id,
        batch_id: batch.id,
        date: attendanceDate,
        status: localAttendance[m.id] || 'ABSENT'
      }));

      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ attendances: records })
      });
      
      toast('Attendance saved successfully', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSavingAttendance(false); }
  };

  const handleToggleSyllabus = async (topicTitle: string) => {
    const existing = completedTopics.find((t: any) => t.topic === topicTitle);
    
    try {
      if (existing) {
        // Toggle off: Delete the record
        await fetchWithAuth(`/batches/syllabus/${existing.id}`, { method: 'DELETE' });
      } else {
        // Toggle on: Add new record
        await fetchWithAuth(`/batches/${batch.id}/syllabus`, {
          method: 'POST', 
          body: JSON.stringify({ topic: topicTitle })
        });
      }
      loadSyllabusData();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[85vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-slate-900">{batch.name}</h2>
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100 text-[10px] font-bold uppercase tracking-widest">
                {batch.level}
              </span>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              Batch Management Center
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3 py-1 mr-2 shadow-sm">
              <div className="flex flex-col">
                <span className="text-[7px] font-bold text-slate-400 uppercase leading-none mb-1">Start</span>
                <input 
                  type="date" 
                  value={exportStartDate} 
                  onChange={e => setExportStartDate(e.target.value)}
                  className="text-[9px] font-bold text-slate-700 outline-none bg-transparent"
                />
              </div>
              <div className="w-px h-6 bg-slate-100" />
              <div className="flex flex-col">
                <span className="text-[7px] font-bold text-slate-400 uppercase leading-none mb-1">End</span>
                <input 
                  type="date" 
                  value={exportEndDate} 
                  onChange={e => setExportEndDate(e.target.value)}
                  className="text-[9px] font-bold text-slate-700 outline-none bg-transparent"
                />
              </div>
              <button
                onClick={handleExport}
                disabled={exporting}
                className="ml-1 p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all disabled:opacity-50"
                title="Export Selected Range"
              >
                {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              </button>
            </div>
            <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl text-slate-400 hover:text-slate-900 transition-all shadow-sm border border-transparent hover:border-slate-100">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 px-8 bg-white shrink-0">
          {[
            { id: 'members', label: 'Members', icon: Users, color: 'text-blue-600' },
            { id: 'attendance', label: 'Attendance', icon: Calendar, color: 'text-emerald-600' },
            { id: 'syllabus', label: 'Syllabus', icon: BookOpen, color: 'text-indigo-600' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-widest transition-all border-b-2",
                activeTab === tab.id 
                  ? `${tab.color} border-current` 
                  : "text-slate-400 border-transparent hover:text-slate-600"
              )}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8" data-lenis-prevent>
          {activeTab === 'members' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-slate-900">Enrolled Students ({members.length})</h3>
                <button onClick={onEnroll} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all">
                  + Enroll Student
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {members.map(member => (
                  <div key={member.id} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-sm font-bold">
                        {member.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{member.name}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase">{member.level}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => onRemoveStudent(member.id)}
                      className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {members.length === 0 && (
                  <p className="col-span-full text-center py-10 text-slate-400 italic">No students in this batch.</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="space-y-6">
               <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Daily Attendance</h3>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">Audit trail enabled: {academy?.name}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <input 
                      type="date" 
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button 
                      onClick={handleSaveAttendance}
                      disabled={savingAttendance}
                      className="px-6 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {savingAttendance ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                      Save All
                    </button>
                  </div>
               </div>
               
               <div className="grid grid-cols-1 gap-2">
                  {members.map(member => {
                    const status = localAttendance[member.id] || 'ABSENT';
                    return (
                      <div key={member.id} className={cn(
                        "p-4 rounded-2xl border transition-all flex items-center justify-between",
                        status === 'PRESENT' ? "bg-emerald-50/30 border-emerald-100" : 
                        status === 'EXCUSED' ? "bg-amber-50/30 border-amber-100" : "bg-white border-slate-100"
                      )}>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white text-xs font-bold">
                              {member.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{member.name}</p>
                              <p className="text-[10px] font-bold text-slate-400 uppercase">
                                Sessions: {member.sessions_used} / {member.total_sessions || '∞'}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            {(['PRESENT', 'ABSENT', 'EXCUSED'] as const).map(s => (
                              <button
                                key={s}
                                onClick={() => setLocalAttendance((prev: any) => ({ ...prev, [member.id]: s }))}
                                className={cn(
                                  "w-10 h-10 rounded-xl border text-[10px] font-bold flex items-center justify-center transition-all",
                                  status === s 
                                    ? s === 'PRESENT' ? "bg-emerald-500 border-emerald-600 text-white" :
                                      s === 'ABSENT'  ? "bg-rose-500 border-rose-600 text-white" :
                                      "bg-amber-500 border-amber-600 text-white"
                                    : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                                )}
                              >
                                {s === 'PRESENT' ? 'P' : s === 'ABSENT' ? 'A' : 'E'}
                              </button>
                            ))}
                          </div>
                      </div>
                    );
                  })}
               </div>
            </div>
          )}

          {activeTab === 'syllabus' && (
            <div className="space-y-6">
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Level Curriculum: {batch.level}</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Official topics for this level</p>
                  </div>
                </div>

              {loading ? (
                <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-slate-300" /></div>
              ) : (
                <div className="space-y-3">
                  {curriculum.map((topic: any) => {
                    const progress = completedTopics.find((t: any) => t.topic === topic.title);
                    const isCompleted = !!progress;

                    return (
                      <div key={topic.id} className={cn(
                        "p-5 rounded-3xl border transition-all flex items-center justify-between",
                        isCompleted ? "bg-emerald-50/50 border-emerald-100" : "bg-white border-slate-100 shadow-sm"
                      )}>
                        <div className="flex items-center gap-4">
                          <button 
                            onClick={() => handleToggleSyllabus(topic.title)}
                            className={cn(
                              "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all",
                              isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-200 hover:border-blue-500"
                            )}
                          >
                            {isCompleted && <CheckCircle size={14} />}
                          </button>
                          <div>
                            <p className={cn("text-sm font-bold tracking-tight", isCompleted && "text-slate-400 line-through")}>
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
                  {curriculum.length === 0 && (
                    <div className="bg-slate-50 p-10 rounded-3xl border border-dashed border-slate-200 text-center">
                      <BookOpen size={32} className="mx-auto text-slate-200 mb-4" />
                      <p className="text-sm text-slate-400 italic">No official curriculum topics defined for the "{batch.level}" level yet.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BatchDetailModal;
