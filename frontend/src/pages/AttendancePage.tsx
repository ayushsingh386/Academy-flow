 
import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import {
  ChevronLeft, ChevronRight, CheckCircle, XCircle, Clock,
  Users, AlertCircle, Loader2, Filter, Download
} from 'lucide-react';
import { format, getDaysInMonth, getDay, isToday } from 'date-fns';
import { useToast } from '../context/ToastContext';
import AttendanceModal from '../components/AttendanceModal';
import { supabase } from '../lib/supabase';

interface AttendanceRecord {
  id: string;
  student_id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  batch_id?: string;
  coach_remark?: string;
}

interface Student { id: string; name: string; email?: string; batch_id?: string; }
interface Batch { id: string; name: string; level: string; }

const STATUS_CONFIG = {
  PRESENT: { color: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', icon: CheckCircle, label: 'Present' },
  ABSENT:  { color: 'bg-red-500',     text: 'text-red-700',     bg: 'bg-red-50',     icon: XCircle,     label: 'Absent'  },
  LATE:    { color: 'bg-amber-500',   text: 'text-amber-700',   bg: 'bg-amber-50',   icon: Clock,       label: 'Late'    },
  EXCUSED: { color: 'bg-blue-400',    text: 'text-blue-700',    bg: 'bg-blue-50',    icon: AlertCircle, label: 'Excused' },
};

const AttendancePage: React.FC = () => {
  const { academy, role } = useAuth();
  const [loading, setLoading] = useState(true);

  // Calendar nav
  const today = new Date();
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  // Data
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [marking, setMarking] = useState<string | null>(null);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStartDate, setExportStartDate] = useState<string>('');
  const [exportEndDate, setExportEndDate] = useState<string>('');
  const { toast } = useToast();

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = getDaysInMonth(viewDate);

  // Derived lists
  const filteredStudents = selectedBatch === 'all'
    ? students
    : students.filter(s => s.batch_id === selectedBatch);

  const handleExport = async () => {
    try {
      setExporting(true);
      
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || localStorage.getItem('staff_token');

      if (!session && token) {
        try {
          JSON.parse(atob(token.split('.')[1]));
        } catch (e) {
          console.warn('Could not parse staff token', e);
        }
      }

      const params = new URLSearchParams();
      if (selectedBatch !== 'all') params.append('batch_id', selectedBatch);
      if (exportStartDate) params.append('start_date', exportStartDate);
      if (exportEndDate) params.append('end_date', exportEndDate);

      const response = await fetchWithAuth(`/attendance/export?${params.toString()}`, { isBlob: true });

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_report_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast('Attendance report downloaded', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to export attendance', 'error');
    } finally {
      setExporting(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!academy) return;
    setLoading(true);
    
    try {
      const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
      const [att, stud, bat] = await Promise.all([
        fetchWithAuth(`/attendance/all?month=${monthStr}`).catch(() => []),
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/batches').catch(() => []),
      ]);
      setAttendance(att || []);
      setStudents(stud || []);
      setBatches(bat || []);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, year, month]);

  useEffect(() => { loadData(); }, [loadData]);

  const getAttendance = (studentId: string, day: number): AttendanceRecord | undefined => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return attendance.find(a => a.student_id === studentId && a.date?.startsWith(dateStr));
  };

  const markAttendance = async (studentId: string, batchId: string | undefined, day: number, status: AttendanceRecord['status']) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const key = `${studentId}-${dateStr}`;
    setMarking(key);
    try {
      await fetchWithAuth('/attendance', {
        method: 'POST',
        body: JSON.stringify({ student_id: studentId, batch_id: batchId, date: dateStr, status })
      });
      await loadData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setMarking(null);
    }
  };

  // Student month stats
  const getStudentStats = (studentId: string) => {
    const recs = attendance.filter(a => a.student_id === studentId);
    const present = recs.filter(r => r.status === 'PRESENT').length;
    const absent  = recs.filter(r => r.status === 'ABSENT').length;
    const total   = present + absent;
    return { present, absent, rate: total > 0 ? Math.round((present / total) * 100) : 0 };
  };

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Build day columns (include weekends as requested)
  const classDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="p-4 sm:p-6 max-w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Users className="text-blue-600" size={24} />
            Student Attendance
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Mark and see attendance of each student for the month
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative">
          <div className="flex items-center gap-1.5 p-1 bg-slate-50 border border-slate-100 rounded-xl">
            <button onClick={prevMonth} className="p-1.5 hover:bg-white rounded-lg transition-colors">
              <ChevronLeft size={14} className="text-slate-600" />
            </button>
            <span className="px-2 py-1 font-bold text-slate-900 text-[11px] min-w-[100px] text-center uppercase tracking-wider">
              {format(viewDate, 'MMMM yyyy')}
            </span>
            <button onClick={nextMonth} disabled={viewDate >= new Date(today.getFullYear(), today.getMonth(), 1)}
              className="p-1.5 hover:bg-white rounded-lg transition-colors disabled:opacity-40">
              <ChevronRight size={14} className="text-slate-600" />
            </button>
          </div>

          <div className="flex items-center gap-3 bg-white border-2 border-slate-200 rounded-2xl px-4 py-2 shadow-sm">
            <div className="flex flex-col">
              <span className="text-[9px] font-bold text-slate-500 uppercase leading-none mb-1">From Date</span>
              <input type="date" value={exportStartDate} onChange={e => setExportStartDate(e.target.value)}
                className="text-xs font-bold text-slate-900 outline-none bg-transparent" />
            </div>
            <div className="w-px h-8 bg-slate-200" />
            <div className="flex flex-col">
              <span className="text-[9px] font-bold text-slate-500 uppercase leading-none mb-1">To Date</span>
              <input type="date" value={exportEndDate} onChange={e => setExportEndDate(e.target.value)}
                className="text-xs font-bold text-slate-900 outline-none bg-transparent" />
            </div>
          </div>

          <button onClick={handleExport} disabled={exporting}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50 active:scale-95">
            {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            Download Report
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <Filter size={14} className="text-slate-400" />
          <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)}
            className="text-sm font-medium text-slate-700 outline-none bg-transparent">
            <option value="all">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <span key={key} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${cfg.bg} ${cfg.text}`}>
              <span className={`w-2 h-2 rounded-full ${cfg.color}`} />
              {cfg.label}
            </span>
          ))}
        </div>
        <div className="flex-1" />
        {selectedBatch !== 'all' && (
          <div className="flex gap-2">
            <button 
              onClick={() => setShowBatchModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
            >
              <CheckCircle size={16} />
              Mark Batch Attendance
            </button>
            <button 
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-sm font-bold hover:bg-emerald-100 transition-all shadow-sm disabled:opacity-50"
              title="Download Batch Report"
            >
              {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>Download Batch Report</span>
            </button>
          </div>
        )}
      </div>

      

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={28} className="animate-spin text-blue-600" />
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Users size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-bold">No students found</p>
          <p className="text-sm mt-1">Change the batch or add students first</p>
        </div>
      ) : (
        <>
          {/* ── Statistics Summary ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Students', value: filteredStudents.length, color: 'text-slate-900', bg: 'bg-slate-50', icon: Users },
              { label: 'Attendance %', value: `${Math.round(filteredStudents.reduce((s, st) => s + getStudentStats(st.id).rate, 0) / (filteredStudents.length || 1))}%`, color: 'text-emerald-700', bg: 'bg-emerald-50', icon: CheckCircle },
              { label: 'Total Days', value: classDays.length, color: 'text-blue-700', bg: 'bg-blue-50', icon: Clock },
              { label: 'Less Attendance', value: filteredStudents.filter(s => getStudentStats(s.id).rate < 75 && getStudentStats(s.id).present > 0).length, color: 'text-red-700', bg: 'bg-red-50', icon: XCircle },
            ].map(stat => (
              <div key={stat.label} className={`${stat.bg} rounded-2xl p-4 flex items-start gap-3`}>
                <stat.icon size={18} className={stat.color} />
                <div>
                  <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Monthly Grid ── */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="table-scroll">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="sticky left-0 bg-slate-50 z-10 text-left px-4 py-3 font-bold text-slate-500 uppercase tracking-wider min-w-[160px]">
                      Student
                    </th>
                    <th className="px-3 py-3 font-bold text-slate-500 uppercase tracking-wider min-w-[80px]">
                      Attendance %
                    </th>
                    {classDays.map(d => {
                      const date = new Date(year, month, d);
                      const isTodayCol = isToday(date);
                      return (
                        <th key={d} className={`px-1 py-3 font-bold text-center min-w-[36px] border-r border-slate-100 ${isTodayCol ? 'bg-blue-50 text-blue-600' : 'text-slate-400'}`}>
                          <div className="text-[9px] uppercase">{weekdays[getDay(date)]}</div>
                          <div className={`text-sm font-bold mt-0.5 ${isTodayCol ? 'text-blue-600' : 'text-slate-700'}`}>{d}</div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((student, si) => {
                    const stats = getStudentStats(student.id);
                    return (
                      <tr key={student.id} className={`hover:bg-slate-50/70 transition-colors ${si % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                        {/* Student name */}
                        <td className="sticky left-0 bg-white z-10 px-4 py-3 border-r border-slate-200 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                          <p className="font-bold text-slate-900 text-sm truncate max-w-[140px]">{student.name}</p>
                          {student.batch_id && (
                            <p className="text-[9px] text-slate-400 font-medium">
                              {batches.find(b => b.id === student.batch_id)?.name || ''}
                            </p>
                          )}
                        </td>

                        {/* Attendance rate */}
                        <td className="px-3 py-3 text-center border-r border-slate-100">
                          <span className={`text-xs font-bold px-2 py-1 rounded-lg ${
                            stats.rate >= 75 ? 'bg-emerald-100 text-emerald-700' :
                            stats.rate >= 50 ? 'bg-amber-100 text-amber-700' :
                            stats.present > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {stats.present > 0 ? `${stats.rate}%` : '—'}
                          </span>
                        </td>

                        {/* Day cells */}
                        {classDays.map(d => {
                          const rec = getAttendance(student.id, d);
                          const key = `${student.id}-${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const isLoading = marking === key;
                          const isFuture = new Date(year, month, d) > today;

                          return (
                            <td key={d} className="px-1 py-2 text-center border-r border-slate-50">
                              {isFuture ? (
                                <span className="inline-block w-6 h-6 rounded-lg bg-slate-50" />
                              ) : isLoading ? (
                                <Loader2 size={14} className="animate-spin text-blue-500 mx-auto" />
                              ) : (
                                <select
                                  value={rec?.status || ''}
                                  onChange={e => markAttendance(student.id, student.batch_id, d, e.target.value as AttendanceRecord['status'])}
                                  disabled={role === 'Sales Person'}
                                  className={`w-8 h-7 rounded-lg text-center text-[10px] font-bold cursor-pointer border-0 outline-none transition-all ${
                                    rec?.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' :
                                    rec?.status === 'ABSENT'  ? 'bg-red-100 text-red-700' :
                                    rec?.status === 'LATE'    ? 'bg-amber-100 text-amber-700' :
                                    rec?.status === 'EXCUSED' ? 'bg-blue-100 text-blue-700' :
                                    'bg-slate-100 text-slate-400'
                                  }`}
                                  title={rec?.status || 'Click to mark'}
                                >
                                  <option value="">—</option>
                                  <option value="PRESENT">✓</option>
                                  <option value="ABSENT">✗</option>
                                  <option value="LATE">L</option>
                                  <option value="EXCUSED">E</option>
                                </select>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low attendance warning list */}
          {filteredStudents.filter(s => getStudentStats(s.id).rate < 75 && getStudentStats(s.id).present > 0).length > 0 && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-5">
              <h3 className="font-bold text-red-800 text-sm mb-3 flex items-center gap-2">
                <AlertCircle size={15} /> Students with Attendance Below 75%
              </h3>
              <div className="flex flex-wrap gap-2">
                {filteredStudents
                  .filter(s => getStudentStats(s.id).rate < 75 && getStudentStats(s.id).present > 0)
                  .map(s => {
                    const stats = getStudentStats(s.id);
                    return (
                      <span key={s.id} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-red-200 rounded-full text-xs font-bold text-red-700">
                        {s.name}
                        <span className="bg-red-100 px-1.5 py-0.5 rounded-md">{stats.rate}%</span>
                      </span>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}
      
      {showBatchModal && selectedBatch !== 'all' && (
        <AttendanceModal
          batchId={selectedBatch}
          batchName={batches.find(b => b.id === selectedBatch)?.name || 'Batch'}
          students={filteredStudents}
          onClose={() => {
            setShowBatchModal(false);
            loadData(); // Refresh grid after batch marking
          }}
        />
      )}
    </div>
  );
};

export default AttendancePage;
