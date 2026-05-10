 
import React, { useState, useEffect } from 'react';
import { X, Check, Clock, Loader2, Users, Download } from 'lucide-react';
import { fetchWithAuth, API_URL } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { format } from 'date-fns';

interface Student {
  id: string;
  name: string;
  level?: string;
}

interface AttendanceRecord {
  student_id: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  session_notes?: string;
}

interface Props {
  batchId: string;
  batchName: string;
  students: Student[];
  onClose: () => void;
}

const STATUS_CONFIG = {
  PRESENT: { label: 'Present', color: 'emerald', icon: Check },
  ABSENT:  { label: 'Absent',  color: 'red',     icon: X },
  LATE:    { label: 'Late',    color: 'amber',   icon: Clock },
  EXCUSED: { label: 'Excused', color: 'blue',    icon: Users },
} as const;

const AttendanceModal: React.FC<Props> = ({ batchId, batchName, students, onClose }) => {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>(() =>
    Object.fromEntries(students.map(s => [s.id, { student_id: s.id, status: 'PRESENT' }]))
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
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

      const response = await fetch(`${API_URL}/attendance/export?batch_id=${batchId}`, {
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
      a.download = `attendance_${batchName.replace(/\s+/g, '_')}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;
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

  // Re-init when students change
  useEffect(() => {
    setRecords(Object.fromEntries(
      students.map(s => [s.id, { student_id: s.id, status: 'PRESENT' }])
    ));
  }, [students]);

  const setStatus = (studentId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED') => {
    setRecords(prev => ({ ...prev, [studentId]: { ...prev[studentId], status } }));
  };

  const handleSave = async () => {
    setSaving(true);
    
    try {
      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({
          attendances: Object.values(records).map(r => ({
            student_id: r.student_id,
            batch_id: batchId,
            date,
            status: r.status,
          })),
        }),
      });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 1200);
    } catch (e: any) {
      toast(e.message || 'Failed to save attendance', 'error');
    } finally {
      setSaving(false);
    }
  };

  const presentCount  = Object.values(records).filter(r => r.status === 'PRESENT').length;
  const absentCount   = Object.values(records).filter(r => r.status === 'ABSENT').length;
  const lateCount     = Object.values(records).filter(r => r.status === 'LATE').length;
  const excusedCount  = Object.values(records).filter(r => r.status === 'EXCUSED').length;

  return (
    <div className="modal-backdrop z-[100] animate-in fade-in duration-300">
      <div className="modal-sheet w-full max-w-lg bg-white rounded-ag shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[85vh] animate-in zoom-in-95 duration-300 border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center px-6 md:px-10 py-6 md:py-8 bg-slate-900 text-white shrink-0">
          <div>
            <h2 className="text-lg md:text-xl font-bold italic uppercase tracking-tight">Mark Attendance</h2>
            <p className="text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1 truncate max-w-[200px]">{batchName}</p>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="p-2 md:p-2.5 text-white/60 hover:text-white hover:bg-white/10 rounded-xl transition-all disabled:opacity-50"
              title="Export Batch Attendance to Excel"
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            </button>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors" aria-label="Close modal"><X size={20} /></button>
          </div>
        </div>

        <div className="px-6 md:px-10 py-4 md:py-5 bg-slate-50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Session Date</span>
              <input
                type="date"
                value={date}
                max={today}
                onChange={e => setDate(e.target.value)}
                className="text-xs font-bold text-slate-900 bg-transparent outline-none cursor-pointer"
              />
            </div>
          </div>
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div className="flex items-center gap-1.5 text-[9px] md:text-[10px] font-bold text-emerald-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {presentCount} P
            </div>
            <div className="flex items-center gap-1.5 text-[9px] md:text-[10px] font-bold text-rose-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              {absentCount} A
            </div>
            <div className="flex items-center gap-1.5 text-[9px] md:text-[10px] font-bold text-amber-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {lateCount} L
            </div>
            <div className="flex items-center gap-1.5 text-[9px] md:text-[10px] font-bold text-blue-600 uppercase tracking-tight">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              {excusedCount} E
            </div>
          </div>
        </div>

        {/* Student list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2" data-lenis-prevent>
          {students.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <Users size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-bold">No students in this batch</p>
            </div>
          ) : (
            students.map(student => {
              const record = records[student.id];
              const status = record?.status || 'PRESENT';
              return (
                <div key={student.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm">
                      {student.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 text-sm">{student.name}</p>
                      {student.level && <p className="text-[11px] text-gray-400 font-medium">{student.level}</p>}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {(Object.keys(STATUS_CONFIG) as Array<keyof typeof STATUS_CONFIG>).map(s => {
                      const cfg = STATUS_CONFIG[s];
                      const Icon = cfg.icon;
                      const isActive = status === s;
                      return (
                        <button
                          key={s}
                          onClick={() => setStatus(student.id, s)}
                          title={cfg.label}
                          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                            isActive
                              ? s === 'PRESENT'  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-100'
                              : s === 'ABSENT'   ? 'bg-red-500 text-white shadow-md shadow-red-100'
                              : s === 'LATE'     ? 'bg-amber-500 text-white shadow-md shadow-amber-100'
                              :                    'bg-blue-500 text-white shadow-md shadow-blue-100'
                              : 'bg-white border border-gray-200 text-gray-300 hover:border-gray-300'
                          }`}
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
        <div className="p-4 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 text-sm font-bold text-gray-600 bg-gray-100 rounded-2xl hover:bg-gray-200 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || saved || students.length === 0}
            className={`flex-1 py-3 text-sm font-bold rounded-2xl flex items-center justify-center gap-2 transition-all ${
              saved
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60'
            }`}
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
