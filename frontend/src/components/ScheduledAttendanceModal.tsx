 
import React, { useState, useEffect, useCallback } from 'react';
import { Check, X, AlertCircle, Loader2, Clock, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED';

interface Student {
  id: string;
  name: string;
  age?: number;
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
    time_slot: string;   // e.g. "Mon/Wed 4:00 PM – 5:00 PM"
    level: string;
    coaches?: { name: string };
  };
  students: Student[];
  onSuccess?: () => void;
}

// ─── Parse days from time_slot string ─────────────────────────────────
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
  return found.length ? found : [new Date().getDay()]; // default today
};

// Returns past/current session dates for this batch (last 30 days)
const getSessionDates = (timeSlot: string, weeksBack = 3): string[] => {
  const days = parseDaysFromSlot(timeSlot);
  const dates: string[] = [];
  const today = new Date();

  for (let w = weeksBack; w >= 0; w--) {
    for (const day of days) {
      const d = new Date(today);
      d.setDate(today.getDate() - w * 7);
      // find that day of week in the week
      const diff = day - d.getDay();
      d.setDate(d.getDate() + diff);
      if (d <= today) {
        const iso = d.toISOString().split('T')[0];
        if (!dates.includes(iso)) dates.push(iso);
      }
    }
  }
  return dates.sort((a, b) => b.localeCompare(a)); // newest first
};

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; bg: string; text: string; activeBg: string; icon: any }> = {
  PRESENT: {
    label: 'P', bg: 'bg-emerald-50 border-emerald-100 text-emerald-400',
    text: 'text-emerald-700', activeBg: 'bg-emerald-500 border-emerald-600 text-white',
    icon: Check,
  },
  ABSENT: {
    label: 'A', bg: 'bg-red-50 border-red-100 text-red-400',
    text: 'text-red-700', activeBg: 'bg-red-500 border-red-600 text-white',
    icon: X,
  },
  EXCUSED: {
    label: 'E', bg: 'bg-amber-50 border-amber-100 text-amber-400',
    text: 'text-amber-700', activeBg: 'bg-amber-500 border-amber-600 text-white',
    icon: AlertCircle,
  },
};

const ScheduledAttendanceModal: React.FC<Props> = ({ isOpen, onClose, batch, students, onSuccess }) => {
  const sessionDates = getSessionDates(batch.time_slot || '', 4);
  const [selectedDate, setSelectedDate] = useState<string>(sessionDates[0] || new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<AttendanceRecord>({});
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [markedInfo, setMarkedInfo] = useState<{ at: string, by: string } | null>(null);
  const { toast } = useToast();

  // Load existing attendance for selected date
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
          by: data[0].marked_by_name || 'Staff' // I'll need to join or just show it's marked
        });
      } else {
        setMarkedInfo(null);
      }

      // pre-fill students with no record as ABSENT
      students.forEach(s => {
        if (!map[s.id]) map[s.id] = 'ABSENT';
      });
      setAttendance(map);
    } catch {
      // If no existing records, default all to PRESENT
      const map: AttendanceRecord = {};
      students.forEach(s => { map[s.id] = 'PRESENT'; });
      setAttendance(map);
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

  const markAll = (status: AttendanceStatus) => {
    const map: AttendanceRecord = {};
    students.forEach(s => { map[s.id] = status; });
    setAttendance(map);
  };

  const handleSave = async () => {
    setSaving(true); 
    try {
      const records = students.map(s => ({
        student_id: s.id,
        status: attendance[s.id] || 'ABSENT',
        date: selectedDate,
        batch_id: batch.id,
      }));
      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      setSaved(true);
      onSuccess?.();
      setTimeout(() => setSaved(false), 3000);
    } catch (e: any) {
      toast(e.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const presentCount  = students.filter(s => attendance[s.id] === 'PRESENT').length;
  const absentCount   = students.filter(s => attendance[s.id] === 'ABSENT').length;
  const excusedCount  = students.filter(s => attendance[s.id] === 'EXCUSED').length;
  const dateIndex     = sessionDates.indexOf(selectedDate);

  const formatDate = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()} data-lenis-prevent>
        {/* Header */}
        <div className="px-7 py-5 bg-slate-900 rounded-t-3xl text-white shrink-0">
          <div className="flex justify-between items-start mb-1">
            <div>
              <h3 className="text-base font-bold">{batch.name}</h3>
              <p className="text-xs text-slate-400 font-medium">{batch.level} · {batch.coaches?.name || 'Unassigned'}</p>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg transition-colors"><X size={18} /></button>
          </div>
          <div className="flex items-center gap-1 mt-2 text-xs text-slate-300 font-medium">
            <Clock size={12} />
            <span>{batch.time_slot}</span>
          </div>
        </div>

        {/* Session date navigation */}
        <div className="px-7 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Session Date</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { if (dateIndex < sessionDates.length - 1) setSelectedDate(sessionDates[dateIndex + 1]); }}
                disabled={dateIndex >= sessionDates.length - 1}
                className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30 transition-colors"
              ><ChevronLeft size={14} /></button>
              <span className="text-xs font-bold text-slate-700 min-w-[140px] text-center">{formatDate(selectedDate)}</span>
              <button
                onClick={() => { if (dateIndex > 0) setSelectedDate(sessionDates[dateIndex - 1]); }}
                disabled={dateIndex === 0}
                className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30 transition-colors"
              ><ChevronRight size={14} /></button>
            </div>
            {/* Custom date override */}
            <input
              type="date"
              value={selectedDate}
              max={new Date().toISOString().split('T')[0]}
              onChange={e => setSelectedDate(e.target.value)}
              className="text-[10px] border border-slate-200 rounded-lg px-2 py-1 font-medium outline-none"
            />
          </div>

          {/* Summary badges */}
          <div className="flex gap-2">
            {[
              { label: `${presentCount} Present`, bg: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
              { label: `${absentCount} Absent`,   bg: 'bg-red-50 text-red-700 border-red-100' },
              { label: `${excusedCount} Excused`, bg: 'bg-amber-50 text-amber-700 border-amber-100' },
            ].map(({ label, bg }) => (
              <span key={label} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${bg}`}>{label}</span>
            ))}
            {markedInfo && (
              <div className="flex flex-col items-end ml-auto">
                <div className="flex items-center gap-1.5 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 uppercase tracking-widest">
                  <Check size={10} />
                  <span>Marked by {markedInfo.by}</span>
                </div>
                <div className="text-[8px] font-bold text-slate-400 mt-1 flex items-center gap-1">
                  <Clock size={8} />
                  {new Date(markedInfo.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
              </div>
            )}
          </div>
        </div>


        {/* Bulk actions */}
        <div className="px-7 py-3 border-b border-slate-50 flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Mark All:</span>
          {(['PRESENT', 'ABSENT', 'EXCUSED'] as AttendanceStatus[]).map(s => (
            <button key={s} onClick={() => markAll(s)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all hover:scale-105 ${STATUS_CONFIG[s].activeBg}`}>
              {s[0] + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Student list */}
        <div className="flex-1 overflow-y-auto px-7 py-4 space-y-2">
          {loadingExisting ? (
            <div className="flex items-center justify-center py-8 gap-2 text-slate-400">
              <Loader2 size={18} className="animate-spin" />
              <span className="text-sm font-medium">Loading attendance...</span>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Users size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm font-bold">No students in this batch</p>
            </div>
          ) : students.map(student => {
            const status = attendance[student.id] || 'ABSENT';
            return (
              <div key={student.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                status === 'PRESENT' ? 'bg-emerald-50/50 border-emerald-100' :
                status === 'EXCUSED' ? 'bg-amber-50/50 border-amber-100' :
                'bg-slate-50/50 border-slate-100'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center text-white text-xs font-bold">
                    {student.name[0].toUpperCase()}
                  </div>
                  <p className="text-sm font-bold text-slate-800">{student.name}</p>
                </div>
                <div className="flex gap-1.5">
                  {(['PRESENT', 'ABSENT', 'EXCUSED'] as AttendanceStatus[]).map(s => {
                    const cfg = STATUS_CONFIG[s];
                    const isActive = status === s;
                    return (
                      <button
                        key={s}
                        onClick={() => setStatus(student.id, s)}
                        title={s}
                        className={`w-9 h-9 rounded-xl border font-bold text-xs flex items-center justify-center transition-all hover:scale-110 ${
                          isActive ? cfg.activeBg : cfg.bg
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-7 py-5 border-t border-slate-100 shrink-0 space-y-3">
          
          {saved && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs font-bold text-emerald-700 flex items-center gap-2">
              <Check size={13} /> Attendance saved for {formatDate(selectedDate)}!
            </div>
          )}
          <button
            onClick={handleSave}
            disabled={saving || students.length === 0}
            className="w-full py-3.5 bg-slate-900 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-800 disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            {saving ? <><Loader2 size={15} className="animate-spin" /> Saving...</> : <><Check size={15} /> Save Attendance</>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScheduledAttendanceModal;
