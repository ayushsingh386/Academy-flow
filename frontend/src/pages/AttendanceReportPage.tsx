import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import {
  AlertCircle, Loader2, Filter, Download, Calendar, Search, CheckCircle, XCircle, Clock
} from 'lucide-react';
import { parseISO } from 'date-fns';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface AttendanceRecord {
  id: string;
  student_id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  batch_id?: string;
  coach_remark?: string;
  marked_at?: string;
}

interface Student { id: string; name: string; email?: string; batch_id?: string; }
interface Batch { id: string; name: string; level: string; }

const STATUS_CONFIG = {
  PRESENT: { color: 'emerald', label: 'Present', bg: 'bg-emerald-50 text-emerald-700 border-emerald-100', icon: CheckCircle },
  ABSENT:  { color: 'red', label: 'Absent', bg: 'bg-red-50 text-red-700 border-red-100', icon: XCircle },
  LATE:    { color: 'amber', label: 'Late', bg: 'bg-amber-50 text-amber-700 border-amber-100', icon: Clock },
  EXCUSED: { color: 'blue', label: 'Excused', bg: 'bg-blue-50 text-blue-700 border-blue-100', icon: AlertCircle },
};

const AttendanceReportPage: React.FC = () => {
  const { academy } = useAuth();
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState(false);

  // Data
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [riskThreshold, setRiskThreshold] = useState<number>(75);
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    if (!academy) return;
    setLoading(true);
    try {
      const parsed = parseISO(selectedDate);
      const targetMonthStr = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;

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
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, selectedDate, toast]);

  useEffect(() => { loadData(); }, [loadData]);

  // Derived lists & calculations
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

  const getAttendanceForDate = (studentId: string, dateStr: string): AttendanceRecord | undefined => {
    return attendance.find(a => a.student_id === studentId && a.date?.startsWith(dateStr));
  };

  const getStudentStats = useCallback((studentId: string) => {
    const recs = attendance.filter(a => a.student_id === studentId);
    const present = recs.filter(r => r.status === 'PRESENT').length;
    const absent  = recs.filter(r => r.status === 'ABSENT').length;
    const total   = present + absent;
    return { present, absent, rate: total > 0 ? Math.round((present / total) * 100) : 0 };
  }, [attendance]);

  const atRiskStudents = useMemo(() => {
    return students.filter(s => {
      const stats = getStudentStats(s.id);
      return stats.rate < riskThreshold && stats.present > 0;
    });
  }, [students, getStudentStats, riskThreshold]);

  const handleExport = async () => {
    try {
      setExporting(true);
      const params = new URLSearchParams();
      if (selectedBatch !== 'all') params.append('batch_id', selectedBatch);
      params.append('start_date', selectedDate);
      params.append('end_date', selectedDate);

      const response = await fetchWithAuth(`/attendance/export?${params.toString()}`, { isBlob: true });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_report_${selectedDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast('Attendance report downloaded', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to export report', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Calendar className="text-primary" size={24} />
            Attendance Report
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Detailed view of attendance status and analysis for any date
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-emerald-700 transition-all shadow-md disabled:opacity-50"
        >
          {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          <span>Export Date Report</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold text-slate-500">Date Selection</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
            <Calendar size={16} className="text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="text-sm font-bold text-slate-900 outline-none bg-transparent w-full cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold text-slate-500">Filter by Batch</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
            <Filter size={16} className="text-slate-400" />
            <select
              value={selectedBatch}
              onChange={e => setSelectedBatch(e.target.value)}
              className="text-sm font-medium text-slate-700 outline-none bg-transparent w-full cursor-pointer"
            >
              <option value="all">All Batches</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold text-slate-500">Search Student</label>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              placeholder="Search by name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="text-sm font-medium text-slate-700 outline-none bg-transparent w-full"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={28} className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main List Table */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
                <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Students Attendance List</h3>
                <span className="text-xs text-slate-400 font-bold">{filteredStudents.length} visible</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Student Name</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Batch</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map(student => {
                      const record = getAttendanceForDate(student.id, selectedDate);
                      const statusCfg = record?.status ? STATUS_CONFIG[record.status] : null;
                      const Icon = statusCfg?.icon;

                      return (
                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-900 text-sm">
                            {student.name}
                          </td>
                          <td className="px-6 py-4 font-semibold text-slate-500">
                            {batches.find(b => b.id === student.batch_id)?.name || 'Unassigned'}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {record?.status && statusCfg ? (
                              <span className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold border", statusCfg.bg)}>
                                {Icon && <Icon size={12} />}
                                {statusCfg.label}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold bg-slate-100 border border-slate-200 text-slate-400">
                                Not Marked
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={3} className="text-center py-12 text-slate-400 font-bold">
                          No student records match filters
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* At-Risk Students Panel */}
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-red-50 text-red-600 rounded-2xl">
                  <AlertCircle size={22} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">At-Risk Students</h3>
                  <p className="text-[10px] font-medium text-slate-400">Attendance rate below {riskThreshold}%</p>
                </div>
              </div>

              <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                {atRiskStudents.length === 0 ? (
                  <p className="text-xs text-slate-500 font-bold italic py-4">No students are currently at risk.</p>
                ) : (
                  atRiskStudents.map(student => {
                    const stats = getStudentStats(student.id);
                    return (
                      <div key={student.id} className="flex items-center justify-between p-3.5 bg-red-50/30 border border-red-100/50 rounded-2xl">
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{student.name}</p>
                          <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                            {batches.find(b => b.id === student.batch_id)?.name || 'Unassigned'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="bg-red-100 text-red-700 px-3 py-1 rounded-xl text-xs font-extrabold">
                            {stats.rate}%
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceReportPage;
