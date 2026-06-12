import React, { useState, useEffect, useCallback } from 'react';
import { Check, X, Clock, Loader2, Users, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchWithAuth, API_URL } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE';

interface Student {
  id: string;
  name: string;
  level?: string;
}

interface AttendanceRecord {
  [studentId: string]: AttendanceStatus;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  batch: {
    id: string;
    name: string;
    time_slot?: string;
    level?: string;
    coaches?: { name: string } | string;
  };
  students: Student[];
  onSuccess?: () => void;
}

const DAY_MAP: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

const parseDaysFromSlot = (timeSlot: string): number[] => {
  if (!timeSlot) return [];
  const lower = timeSlot.toLowerCase();
  const found: number[] = [];
  for (const [key, val] of Object.entries(DAY_MAP)) {
    if (lower.includes(key)) {
      if (!found.includes(val)) found.push(val);
    }
  }
  return found.length ? found : [new Date().getDay()];
};

const getSessionDates = (timeSlot: string, weeksBack = 4): string[] => {
  const days = parseDaysFromSlot(timeSlot);
  const dates: string[] = [];
  const today = new Date();

  for (let w = weeksBack; w >= 0; w--) {
    for (const day of days) {
      const d = new Date(today);
      d.setDate(today.getDate() - w * 7);
      const diff = day - d.getDay();
      d.setDate(d.getDate() + diff);
      if (d <= today) {
        const iso = d.toISOString().split('T')[0];
        if (!dates.includes(iso)) dates.push(iso);
      }
    }
  }
  return dates.sort((a, b) => b.localeCompare(a));
};

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; bg: string; text: string; activeBg: string; icon: any }> = {
  PRESENT: {
    label: 'P', bg: 'bg-emerald-50 border-emerald-100 text-emerald-400',
    text: 'text-emerald-700', activeBg: 'bg-emerald-500 border-emerald-600 text-white shadow-md shadow-emerald-100',
    icon: Check,
  },
  ABSENT: {
    label: 'A', bg: 'bg-rose-50 border-rose-100 text-rose-400',
    text: 'text-rose-700', activeBg: 'bg-red-500 border-red-600 text-white shadow-md shadow-rose-100',
    icon: X,
  },
  LATE: {
    label: 'L', bg: 'bg-amber-50 border-amber-100 text-amber-400',
    text: 'text-amber-700', activeBg: 'bg-amber-500 border-amber-600 text-white shadow-md shadow-amber-100',
    icon: Clock,
  },
  EXCUSED: {
    label: 'E', bg: 'bg-blue-50 border-blue-100 text-blue-400',
    text: 'text-blue-700', activeBg: 'bg-blue-500 border-blue-600 text-white shadow-md shadow-blue-100',
    icon: Users,
  },
};

const AttendanceModal: React.FC<Props> = ({ isOpen, onClose, batch, students, onSuccess }) => {
  const sessionDates = getSessionDates(batch.time_slot || '', 4);
  const [selectedDate, setSelectedDate] = useState<string>(sessionDates[0] || new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<AttendanceRecord>({});
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [markedInfo, setMarkedInfo] = useState<{ at: string, by: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  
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

      const response = await fetch(`${API_URL}/attendance/export?batch_id=${batch.id}`, {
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

  const loadAttendance = useCallback(async () => {
    if (!batch.id || !selectedDate) return;
    setLoadingExisting(true);
    try {
      const data = await fetchWithAuth(`/attendance?batch_id=${batch.id}&date=${selectedDate}`);
      const map: AttendanceRecord = {};
      (data || []).forEach((r: any) => {
        map[r.student_id] = r.status as AttendanceStatus;
      });
      if (data && data.length > 0) {
        setMarkedInfo({ 
          at: data[0].marked_at, 
          by: data[0].marked_by_name || 'Staff'
        });
      } else {
        setMarkedInfo(null);
      }

      // Default students with no record to 'PRESENT'
      students.forEach(s => {
        if (!map[s.id]) map[s.id] = 'PRESENT';
      });
      setAttendance(map);
    } catch {
      const map: AttendanceRecord = {};
      students.forEach(s => { map[s.id] = 'PRESENT'; });
      setAttendance(map);
      setMarkedInfo(null);
    } finally {
      setLoadingExisting(false);
    }
  }, [batch.id, selectedDate, students]);

  useEffect(() => {
    if (isOpen && selectedDate && students.length > 0) {
      setSaved(false);
      loadAttendance();
    }
  }, [isOpen, selectedDate, loadAttendance, students.length]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
  };

  const toggleStatus = (studentId: string) => {
    const currentStatus = attendance[studentId] || 'PRESENT';
    const newStatus = currentStatus === 'PRESENT' ? 'ABSENT' : 'PRESENT';
    setStatus(studentId, newStatus);
  };

  const markAll = (status: AttendanceStatus) => {
    const map: AttendanceRecord = {};
    students.forEach(s => { map[s.id] = status; });
    setAttendance(map);
    toast(`Marked all students as ${status.charAt(0) + status.slice(1).toLowerCase()}`, status === 'ABSENT' ? 'error' : 'success');
  };

  const handleSave = async () => {
    setSaving(true); 
    try {
      const records = students.map(s => ({
        student_id: s.id,
        status: attendance[s.id] || 'PRESENT',
        date: selectedDate,
        batch_id: batch.id,
      }));
      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      setSaved(true);
      onSuccess?.();
      toast('Attendance saved successfully', 'success');
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      toast(e.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const presentCount  = students.filter(s => attendance[s.id] === 'PRESENT').length;
  const absentCount   = students.filter(s => attendance[s.id] === 'ABSENT').length;
  const lateCount     = students.filter(s => attendance[s.id] === 'LATE').length;
  const excusedCount  = students.filter(s => attendance[s.id] === 'EXCUSED').length;
  
  const dateIndex     = sessionDates.indexOf(selectedDate);
  const coachName     = typeof batch.coaches === 'object' ? batch.coaches?.name : batch.coaches || 'Unassigned';

  const formatDate = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={onClose}>
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg max-h-[90vh] sm:max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-200 border border-slate-100 overflow-hidden" onClick={e => e.stopPropagation()} data-lenis-prevent>
        {/* Header */}
        <div className="px-6 md:px-10 py-6 md:py-8 bg-slate-900 text-white shrink-0 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full -mr-16 -mt-16 blur-2xl" />
          <div className="flex justify-between items-start relative z-10">
            <div>
              <h3 className="text-lg md:text-xl font-bold italic uppercase tracking-tight">{batch.name}</h3>
              <p className="text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">
                {batch.level || 'Batch'} · {coachName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExport}
                disabled={exporting}
                className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-xl transition-all disabled:opacity-50"
                title="Export Batch Attendance"
              >
                {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              </button>
              <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={20} /></button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 mt-2.5 text-xs text-slate-300 font-semibold relative z-10">
            <Clock size={13} className="text-blue-400" />
            <span>{batch.time_slot || 'No scheduled time'}</span>
          </div>
        </div>

        {/* Date Selector Row */}
        <div className="px-6 md:px-10 py-4 bg-slate-50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
            <div className="flex flex-col">
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Session Date</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => { if (dateIndex < sessionDates.length - 1) setSelectedDate(sessionDates[dateIndex + 1]); }}
                  disabled={dateIndex >= sessionDates.length - 1}
                  className="p-1 rounded-lg hover:bg-slate-200 disabled:opacity-30 transition-all"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-xs font-bold text-slate-900 min-w-[130px] text-center">{formatDate(selectedDate)}</span>
                <button
                  onClick={() => { if (dateIndex > 0) setSelectedDate(sessionDates[dateIndex - 1]); }}
                  disabled={dateIndex === 0}
                  className="p-1 rounded-lg hover:bg-slate-200 disabled:opacity-30 transition-all"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
              {markedInfo && (
                <span className="text-[9px] text-slate-500 font-semibold mt-1">
                  Marked by {markedInfo.by} on {format(new Date(markedInfo.at), 'dd MMM, hh:mm a')}
                </span>
              )}
            </div>
            
            <input
              type="date"
              value={selectedDate}
              max={new Date().toISOString().split('T')[0]}
              onChange={e => setSelectedDate(e.target.value)}
              className="text-[10px] border border-slate-200 rounded-lg px-2 py-1.5 font-bold bg-white outline-none cursor-pointer shadow-sm hover:border-slate-300"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {presentCount} P
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              {absentCount} A
            </div>
            {lateCount > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 uppercase tracking-tight">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                {lateCount} L
              </div>
            )}
            {excusedCount > 0 && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 uppercase tracking-tight">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                {excusedCount} E
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions row */}
        <div className="px-6 md:px-10 py-3 bg-white border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Actions</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => markAll('PRESENT')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold transition-all hover:bg-emerald-100 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Check size={12} className="stroke-[3]" />
              Mark All Present
            </button>
            <button
              onClick={() => markAll('ABSENT')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[10px] font-bold transition-all hover:bg-rose-100 hover:scale-[1.02] active:scale-[0.98]"
            >
              <X size={12} className="stroke-[3]" />
              Mark All Absent
            </button>
          </div>
        </div>

        {/* Student list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadingExisting ? (
            <div className="flex flex-col items-center justify-center py-20 gap-2 text-slate-400">
              <Loader2 size={24} className="animate-spin text-blue-500" />
              <span className="text-xs font-semibold">Syncing existing records...</span>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <Users size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-bold">No students in this batch</p>
            </div>
          ) : (
            students.map(student => {
              const status = attendance[student.id] || 'PRESENT';
              return (
                <div 
                  key={student.id} 
                  onClick={() => toggleStatus(student.id)}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer select-none hover:scale-[1.01] hover:shadow-sm",
                    status === 'PRESENT' 
                      ? 'bg-emerald-50/20 border-emerald-100 hover:border-emerald-200' 
                      : status === 'ABSENT'
                      ? 'bg-rose-50/20 border-rose-100 hover:border-rose-200'
                      : status === 'LATE'
                      ? 'bg-amber-50/20 border-amber-100 hover:border-amber-200'
                      : 'bg-blue-50/20 border-blue-100 hover:border-blue-200'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm transition-all",
                      status === 'PRESENT' ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-sm shadow-emerald-200' :
                      status === 'ABSENT' ? 'bg-gradient-to-br from-rose-400 to-rose-600 shadow-sm shadow-rose-200' :
                      status === 'LATE' ? 'bg-gradient-to-br from-amber-400 to-amber-600 shadow-sm' :
                      'bg-gradient-to-br from-blue-400 to-blue-600 shadow-sm'
                    )}>
                      {student.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 text-sm">{student.name}</p>
                      {student.level && <p className="text-[11px] text-slate-400 font-medium">{student.level}</p>}
                    </div>
                  </div>
                  <div className="flex gap-1 items-center" onClick={(e) => e.stopPropagation()}>
                    {(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as AttendanceStatus[]).map(s => {
                      const cfg = STATUS_CONFIG[s];
                      const Icon = cfg.icon;
                      const isActive = status === s;
                      return (
                        <button
                          key={s}
                          onClick={() => setStatus(student.id, s)}
                          title={cfg.label}
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center transition-all",
                            isActive
                              ? s === 'PRESENT'  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-100'
                                : s === 'ABSENT'   ? 'bg-red-500 text-white shadow-md shadow-red-100'
                                : s === 'LATE'     ? 'bg-amber-500 text-white shadow-md shadow-amber-100'
                                :                    'bg-blue-500 text-white shadow-md shadow-blue-100'
                              : 'bg-white border border-slate-200 text-slate-300 hover:border-slate-300'
                          )}
                        >
                          <Icon size={14} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex gap-3 shrink-0 bg-white">
          <button
            onClick={onClose}
            className="flex-1 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-all outline-none"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || students.length === 0}
            className={cn(
              "flex-1 py-3 text-sm font-bold rounded-2xl flex items-center justify-center gap-2 transition-all text-white",
              saved ? "bg-emerald-500 hover:bg-emerald-600" : "bg-slate-900 hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 shadow-lg"
            )}
          >
            {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> :
             saved   ? <><Check size={14} /> Saved!</> :
             'Save Attendance'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendanceModal;
