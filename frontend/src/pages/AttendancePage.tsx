import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import {
  ChevronLeft, ChevronRight, CheckCircle, XCircle, Clock,
  Users, Loader2, Search, Calendar, RefreshCw, Save, Check, X
} from 'lucide-react';
import { format, getDaysInMonth, getDay, isToday, parseISO } from 'date-fns';
import { useToast } from '../context/ToastContext';
import AttendanceModal from '../components/AttendanceModal';
import { cn } from '../lib/utils';

interface AttendanceRecord {
  id: string;
  student_id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  batch_id?: string;
  coach_remark?: string;
}

interface Student { id: string; name: string; email?: string; batch_id?: string; }
interface Batch { id: string; name: string; level: string; }

const STATUS_CONFIG = {
  PRESENT: { color: 'emerald', text: 'text-emerald-600 border-emerald-200 hover:bg-emerald-50 bg-white', activeBg: 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-100', icon: CheckCircle, label: 'Present', bg: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  ABSENT:  { color: 'red', text: 'text-red-600 border-red-200 hover:bg-red-50 bg-white', activeBg: 'bg-red-600 text-white border-red-600 shadow-sm shadow-red-100', icon: XCircle, label: 'Absent', bg: 'bg-red-50 text-red-700 border-red-100'  },
  LATE:    { color: 'amber', text: 'text-amber-600 border-amber-200 hover:bg-amber-50 bg-white', activeBg: 'bg-amber-500 text-white border-amber-500 shadow-sm shadow-amber-100', icon: Clock, label: 'Late', bg: 'bg-amber-50 text-amber-700 border-amber-100'    },
};

const AttendancePage: React.FC = () => {
  const { academy, role } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  // Tab View: 'daily' | 'monthly'
  const [viewType, setViewType] = useState<'daily' | 'monthly'>('daily');

  // Daily view states
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskThreshold, setRiskThreshold] = useState<number>(75);
  
  // Pending changes state for daily batch marking
  const [pendingChanges, setPendingChanges] = useState<Record<string, AttendanceRecord['status']>>({});

  // Monthly View States
  const today = new Date();
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  // Data
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [marking, setMarking] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [activeBatchForTopicModal, setActiveBatchForTopicModal] = useState<{ id: string; level: string } | null>(null);
  const { toast } = useToast();

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = getDaysInMonth(viewDate);

  // Derived lists
  const filteredStudents = useMemo(() => {
    let result = selectedBatch === 'all'
      ? students
      : students.filter(s => s.batch_id === selectedBatch);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => s.name.toLowerCase().includes(q));
    }
    return result;
  }, [students, selectedBatch, searchQuery]);

  const loadData = useCallback(async () => {
    if (!academy) return;
    setLoading(true);
    
    try {
      let targetMonthStr = '';
      if (viewType === 'daily') {
        const parsed = parseISO(selectedDate);
        targetMonthStr = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
      } else {
        targetMonthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
      }

      const [att, stud, bat, settingsRes] = await Promise.all([
        fetchWithAuth(`/attendance/all?month=${targetMonthStr}`).catch(() => []),
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/batches').catch(() => []),
        fetchWithAuth('/academies/settings').catch(() => null),
      ]);
      setAttendance(att || []);
      setStudents(stud || []);
      setBatches(bat || []);
      if (settingsRes && typeof settingsRes.attendance_risk_threshold_percent === 'number') {
        setRiskThreshold(settingsRes.attendance_risk_threshold_percent);
      }
      setPendingChanges({});
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, year, month, viewType, selectedDate, toast]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    setPendingChanges({});
  }, [selectedDate]);

  const getAttendanceForDate = (studentId: string, dateStr: string): AttendanceRecord | undefined => {
    return attendance.find(a => a.student_id === studentId && a.date?.startsWith(dateStr));
  };

  const getAttendanceStatus = (studentId: string): AttendanceRecord['status'] | '' => {
    if (pendingChanges[studentId] !== undefined) {
      return pendingChanges[studentId];
    }
    return getAttendanceForDate(studentId, selectedDate)?.status || '';
  };

  const markAttendanceDirect = async (studentId: string, batchId: string | undefined, day: number, status: AttendanceRecord['status']) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const key = `${studentId}-${dateStr}`;
    setMarking(key);
    try {
      await fetchWithAuth('/attendance', {
        method: 'POST',
        body: JSON.stringify({ student_id: studentId, batch_id: batchId, date: dateStr, status })
      });
      await loadData();
      toast('Attendance marked successfully', 'success');
      if (status === 'PRESENT' && batchId) {
        const batch = batches.find(b => b.id === batchId);
        if (batch) {
          setActiveBatchForTopicModal({ id: batch.id, level: batch.level });
        }
      }
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setMarking(null);
    }
  };

  const handleStatusChange = (studentId: string, status: AttendanceRecord['status']) => {
    setPendingChanges(prev => {
      const currentSaved = getAttendanceForDate(studentId, selectedDate)?.status;
      if (currentSaved === status) {
        const next = { ...prev };
        delete next[studentId];
        return next;
      }
      return { ...prev, [studentId]: status };
    });
    if (status === 'PRESENT') {
      const student = students.find(s => s.id === studentId);
      if (student?.batch_id) {
        const batch = batches.find(b => b.id === student.batch_id);
        if (batch) {
          setActiveBatchForTopicModal({ id: batch.id, level: batch.level });
        }
      }
    }
  };

  const markAll = (status: AttendanceRecord['status']) => {
    const changes: Record<string, AttendanceRecord['status']> = {};
    filteredStudents.forEach(s => {
      changes[s.id] = status;
    });
    setPendingChanges(changes);
    toast(`All visible students marked as ${STATUS_CONFIG[status].label}`, 'success');
    if (status === 'PRESENT' && selectedBatch !== 'all') {
      const batch = batches.find(b => b.id === selectedBatch);
      if (batch) {
        setActiveBatchForTopicModal({ id: batch.id, level: batch.level });
      }
    }
  };

  const clearChanges = () => {
    setPendingChanges({});
    toast('Changes discarded', 'info');
  };

  const saveBatchAttendance = async () => {
    const changedStudentIds = Object.keys(pendingChanges);
    if (changedStudentIds.length === 0) return;

    setSaving(true);
    try {
      const records = changedStudentIds.map(studentId => {
        const student = students.find(s => s.id === studentId);
        const batchId = student?.batch_id || selectedBatch !== 'all' ? selectedBatch : undefined;
        return {
          student_id: studentId,
          status: pendingChanges[studentId],
          date: selectedDate,
          batch_id: batchId
        };
      });

      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ records })
      });

      toast('Attendance changes saved successfully', 'success');
      await loadData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save attendance', 'error');
    } finally {
      setSaving(false);
    }
  };

  const getStudentStats = useCallback((studentId: string) => {
    const recs = attendance.filter(a => a.student_id === studentId);
    const present = recs.filter(r => r.status === 'PRESENT').length;
    const absent  = recs.filter(r => r.status === 'ABSENT').length;
    const total   = present + absent;
    return { present, absent, rate: total > 0 ? Math.round((present / total) * 100) : 0 };
  }, [attendance]);



  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const classDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const hasPending = Object.keys(pendingChanges).length > 0;

  return (
    <div className="p-2 sm:p-4 max-w-full space-y-4 bg-[#fafafa] min-h-screen">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
        <div>
          <h1 className="text-[32px] font-bold text-[#1e293b] tracking-tight">
            Attendance Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Mark and track attendance for classes
          </p>
        </div>

        {/* View Toggle Controls & Report Navigation */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-50 border border-slate-100 rounded-xl">
            <button
              onClick={() => setViewType('daily')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                viewType === 'daily' ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-900"
              )}
            >
              Daily Sheet
            </button>
            <button
              onClick={() => setViewType('monthly')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                viewType === 'monthly' ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-900"
              )}
            >
              Monthly Grid
            </button>
          </div>

          <button
            onClick={() => navigate('/reports?tab=attendance')}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-primary/10 active:scale-95"
          >
            <Calendar size={16} />
            <span>View Report</span>
          </button>

          {viewType === 'monthly' && (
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
          )}
        </div>
      </div>

      {/* ── FILTERS & SEARCH ROW ── */}
      <div className={cn(
        "grid gap-6 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm",
        viewType === 'daily' ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2"
      )}>
        {/* Search Student */}
        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-semibold text-slate-500">Search Student</label>
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              placeholder="Search by name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="text-sm text-slate-700 outline-none bg-transparent w-full"
            />
          </div>
        </div>

        {/* Filter by Batch */}
        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-semibold text-slate-500">Filter by Batch</label>
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              className="text-sm text-slate-700 outline-none bg-transparent w-full cursor-pointer"
            >
              <option value="all">All Students</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </div>

        {/* Date Selector (Daily View only) */}
        {viewType === 'daily' && (
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">Date</label>
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="text-sm font-semibold text-slate-900 outline-none bg-transparent w-full cursor-pointer"
              />
              <Calendar size={16} className="text-primary" />
            </div>
          </div>
        )}
      </div>

      {/* Additional Controls Row */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex gap-2 flex-wrap">
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
            <span key={key} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-50 border border-slate-100 text-slate-600">
              <span className={`w-2 h-2 rounded-full bg-${cfg.color}-500`} />
              {cfg.label}
            </span>
          ))}
        </div>
        
        <div className="flex-1" />

        {viewType === 'monthly' && selectedBatch !== 'all' && (
          <div className="flex gap-2">
            <button 
              onClick={() => setShowBatchModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
            >
              <CheckCircle size={16} />
              Mark Batch Attendance
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={28} className="animate-spin text-primary" />
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Users size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-bold">No students found</p>
          <p className="text-sm mt-1">Change the batch or add students first</p>
        </div>
      ) : (
        <>


          {/* ── DAILY SHEET VIEW ── */}
          {viewType === 'daily' && (
            <div className="space-y-4">
              {/* Quick Actions Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-6 py-4 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2.5 border-l-[3px] border-primary pl-3">
                    <span className="text-sm font-bold text-[#1e293b]">Quick Actions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => markAll('PRESENT')}
                      disabled={role === 'Sales Person'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold transition-all hover:bg-slate-50 active:scale-95 disabled:opacity-50"
                    >
                      <CheckCircle size={14} className="text-emerald-500" />
                      Mark All Present
                    </button>
                    <button
                      onClick={() => markAll('ABSENT')}
                      disabled={role === 'Sales Person'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold transition-all hover:bg-slate-50 active:scale-95 disabled:opacity-50"
                    >
                      <XCircle size={14} className="text-red-500" />
                      Mark All Absent
                    </button>
                    <button
                      onClick={clearChanges}
                      disabled={!hasPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold transition-all hover:bg-slate-50 active:scale-95 disabled:opacity-50"
                    >
                      <RefreshCw size={14} className="text-slate-500" />
                      Clear Changes
                    </button>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-400">
                  {filteredStudents.length} students visible
                </span>
              </div>

              {/* Student Table */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px] sm:min-w-full">
                  <thead>
                    <tr className="bg-white border-b border-slate-100">
                      <th className="px-8 py-5 text-sm font-semibold text-slate-500">Student Name</th>
                      <th className="px-8 py-5 text-sm font-semibold text-slate-500 text-right sm:text-left">Attendance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map(student => {
                      const status = getAttendanceStatus(student.id);
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-8 py-6">
                            <span className="font-bold text-slate-900 text-base">{student.name}</span>
                          </td>
                          <td className="px-8 py-6">
                            <div className="flex gap-3 justify-end sm:justify-start">
                              {(['PRESENT', 'ABSENT', 'LATE'] as const).map(s => {
                                const cfg = STATUS_CONFIG[s];
                                const Icon = cfg.icon;
                                const isActive = status === s;
                                
                                return (
                                  <button
                                    key={s}
                                    onClick={() => handleStatusChange(student.id, s)}
                                    disabled={role === 'Sales Person'}
                                    className={cn(
                                      "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all disabled:opacity-50",
                                      isActive ? cfg.activeBg : cfg.text
                                    )}
                                  >
                                    <Icon size={16} />
                                    <span>{cfg.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Sticky Save Bar */}
              <div className="bg-white border border-slate-100 shadow-lg rounded-2xl p-4 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full transition-colors",
                    hasPending ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
                  )} />
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {hasPending ? 'Unsaved Changes' : 'All Saved'}
                    </p>
                    <p className="text-[10px] font-medium text-slate-400">
                      {hasPending 
                        ? `${Object.keys(pendingChanges).length} pending change(s) to save` 
                        : 'No pending changes to save'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={saveBatchAttendance}
                  disabled={saving || !hasPending}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/95 transition-all shadow-md shadow-primary/10 disabled:opacity-50 active:scale-95"
                >
                  {saving ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save size={14} />
                      <span>Save Attendance</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ── MONTHLY MATRIX GRID ── */}
          {viewType === 'monthly' && (
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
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
                          <th key={d} className={`px-1 py-3 font-bold text-center min-w-[36px] border-r border-slate-100 ${isTodayCol ? 'bg-primary/5 text-primary' : 'text-slate-400'}`}>
                            <div className="text-[9px] uppercase">{weekdays[getDay(date)]}</div>
                            <div className={`text-sm font-bold mt-0.5 ${isTodayCol ? 'text-primary' : 'text-slate-700'}`}>{d}</div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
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
                            <span className={cn(
                              "text-xs font-bold px-2 py-1 rounded-lg",
                              stats.rate >= riskThreshold ? 'bg-emerald-100 text-emerald-700' :
                              stats.rate >= Math.max(40, riskThreshold - 20) ? 'bg-amber-100 text-amber-700' :
                              stats.present > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-400'
                            )}>
                              {stats.present > 0 ? `${stats.rate}%` : '—'}
                            </span>
                          </td>

                          {/* Day cells */}
                          {classDays.map(d => {
                            const rec = getAttendanceForDate(student.id, `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
                            const key = `${student.id}-${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                            const isLoading = marking === key;
                            const isFuture = new Date(year, month, d) > today;

                            return (
                              <td key={d} className="px-1 py-2 text-center border-r border-slate-50">
                                {isFuture ? (
                                  <span className="inline-block w-6 h-6 rounded-lg bg-slate-50" />
                                ) : isLoading ? (
                                  <Loader2 size={14} className="animate-spin text-primary mx-auto" />
                                ) : (
                                  <select
                                    value={rec?.status || ''}
                                    onChange={e => markAttendanceDirect(student.id, student.batch_id, d, e.target.value as AttendanceRecord['status'])}
                                    disabled={role === 'Sales Person'}
                                    className={cn(
                                      "w-8 h-7 rounded-lg text-center text-[10px] font-bold cursor-pointer border-0 outline-none transition-all",
                                      rec?.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-700' :
                                      rec?.status === 'ABSENT'  ? 'bg-red-100 text-red-700' :
                                      rec?.status === 'LATE'    ? 'bg-amber-100 text-amber-700' :
                                      'bg-slate-100 text-slate-400'
                                    )}
                                    title={rec?.status || 'Click to mark'}
                                  >
                                    <option value="">—</option>
                                    <option value="PRESENT">✓</option>
                                    <option value="ABSENT">✗</option>
                                    <option value="LATE">L</option>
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
          )}

        </>
      )}
      
      {showBatchModal && selectedBatch !== 'all' && (
        <AttendanceModal
          isOpen={showBatchModal}
          batch={batches.find(b => b.id === selectedBatch) || { id: selectedBatch, name: 'Batch' }}
          students={filteredStudents}
          onClose={() => {
            setShowBatchModal(false);
            loadData();
          }}
        />
      )}

      {activeBatchForTopicModal && (
        <TopicSelectionModal
          isOpen={!!activeBatchForTopicModal}
          onClose={() => setActiveBatchForTopicModal(null)}
          batchId={activeBatchForTopicModal.id}
          batchLevel={activeBatchForTopicModal.level}
        />
      )}
    </div>
  );
};

interface TopicSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  batchId: string;
  batchLevel: string;
}

const TopicSelectionModal: React.FC<TopicSelectionModalProps> = ({ isOpen, onClose, batchId, batchLevel }) => {
  const [loading, setLoading] = useState(true);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [completedTopics, setCompletedTopics] = useState<any[]>([]);
  const { toast } = useToast();

  const loadTopics = useCallback(async () => {
    try {
      setLoading(true);
      const [curriculumData, completedData] = await Promise.all([
        fetchWithAuth('/syllabus').catch(() => []),
        fetchWithAuth(`/batches/${batchId}/syllabus`).catch(() => [])
      ]);
      const levelTopics = (curriculumData || []).filter((t: any) => t.level === batchLevel);
      setCurriculum(levelTopics);
      setCompletedTopics(completedData || []);
    } catch (err) {
      console.error('Failed to load topics', err);
    } finally {
      setLoading(false);
    }
  }, [batchId, batchLevel]);

  useEffect(() => {
    if (isOpen) {
      loadTopics();
    }
  }, [isOpen, loadTopics]);

  const handleSelectTopic = async (topicTitle: string) => {
    try {
      const isCompleted = completedTopics.some((t: any) => t.topic === topicTitle);
      if (isCompleted) {
        const existing = completedTopics.find((t: any) => t.topic === topicTitle);
        if (existing) {
          await fetchWithAuth(`/batches/syllabus/${existing.id}`, { method: 'DELETE' });
          toast('Topic unmarked', 'info');
        }
      } else {
        await fetchWithAuth(`/batches/${batchId}/syllabus`, {
          method: 'POST',
          body: JSON.stringify({ topic: topicTitle })
        });
        toast('Topic marked as covered', 'success');
      }
      loadTopics();
    } catch (err: any) {
      toast(err.message || 'Operation failed', 'error');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[2rem] shadow-2xl max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col border border-slate-100">
        <div className="px-6 py-5 bg-primary flex justify-between items-center text-white shrink-0">
          <div>
            <h3 className="text-base font-bold tracking-tight">Select Topic Covered</h3>
            <p className="text-[10px] text-white/80 font-semibold tracking-wider uppercase mt-0.5">Level: {batchLevel}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"><X size={18} /></button>
        </div>

        <div className="p-6 overflow-y-auto space-y-3 flex-1 max-h-[65vh] min-h-[200px]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="animate-spin text-primary" size={24} />
            </div>
          ) : curriculum.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p className="text-sm">No curriculum topics found for level "{batchLevel}"</p>
            </div>
          ) : (
            curriculum.map((topic: any) => {
              const isCompleted = completedTopics.some((t: any) => t.topic === topic.title);
              return (
                <div 
                  key={topic.id}
                  onClick={() => handleSelectTopic(topic.title)}
                  className={cn(
                    "p-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer hover:bg-slate-50/50",
                    isCompleted ? "bg-emerald-50/20 border-emerald-100" : "bg-white border-slate-100 shadow-sm"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all",
                      isCompleted ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-200"
                    )}>
                      {isCompleted && <Check size={12} className="stroke-[3]" />}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{topic.title}</p>
                      {topic.description && (
                        <p className="text-[10px] text-slate-400 mt-0.5">{topic.description}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold transition-all active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendancePage;
