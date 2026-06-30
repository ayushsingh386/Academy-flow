import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Search, AlertTriangle, ExternalLink, Phone, HelpCircle, MessageSquare } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface AtRiskStudent {
  student_id: string;
  name: string;
  phone: string;
  total: number;
  present: number;
  attendancePercentage: number;
}

const AtRiskStudentsPage: React.FC = () => {
  const { academy } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [atRiskStudents, setAtRiskStudents] = useState<AtRiskStudent[]>([]);
  const [threshold, setThreshold] = useState<number>(75);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadAtRiskData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchWithAuth('/students/at-risk');
      if (res) {
        setAtRiskStudents(res.atRiskStudents || []);
        setThreshold(res.threshold ?? 75);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to load at-risk students data', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (academy) {
      loadAtRiskData();
    }
  }, [academy, loadAtRiskData]);

  // Search filter
  const filteredStudents = useMemo(() => {
    if (!searchTerm.trim()) return atRiskStudents;
    const lower = searchTerm.toLowerCase();
    return atRiskStudents.filter(s => s.name.toLowerCase().includes(lower));
  }, [atRiskStudents, searchTerm]);

  // Send WhatsApp message to parent
  const handleWhatsApp = (student: AtRiskStudent) => {
    const cleanPhone = student.phone.replace(/[^0-9]/g, '');
    const message = `Hi, this is a message from ${academy?.academy_name || academy?.name || 'the Academy'} regarding your child ${student.name}'s attendance. Their attendance in the last 30 days is currently at ${student.attendancePercentage}%. Please make sure they attend classes regularly.`;
    const encodedText = encodeURIComponent(message);
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodedText}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Back Button */}
      <div>
        <button 
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all"
        >
          <ChevronLeft size={16} />
          Back to Dashboard
        </button>
      </div>

      {/* Hero Banner Card */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-rose-500">
        {/* Decorative background elements */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-rose-50 rounded-full blur-3xl opacity-50"></div>
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
              <div className="p-2 bg-rose-500 text-white rounded-2xl shadow-md">
                <AlertTriangle size={24} />
              </div>
              At-Risk Students
            </h1>
            <p className="text-sm font-semibold text-slate-500 mt-2">
              Students whose attendance rate in the last 30 days is below the risk threshold ({threshold}%)
            </p>
          </div>
          <div className="bg-rose-50 border border-rose-100 px-5 py-4 rounded-2xl shrink-0 text-center sm:text-right">
            <p className="text-[10px] font-bold text-rose-500 uppercase tracking-widest mb-1">THRESHOLD</p>
            <p className="text-2xl font-black text-rose-700">{threshold}%</p>
          </div>
        </div>
      </div>

      {/* Control Box & Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 space-y-4">
        {/* Search */}
        <div className="relative group max-w-2xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-rose-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search students by name..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-5 py-3.5 bg-slate-50/60 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500/30 transition-all placeholder:text-slate-400"
          />
        </div>

        {/* Counts */}
        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">
          Showing {filteredStudents.length} of {atRiskStudents.length} students at risk
        </div>

        {/* Table wrapper */}
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Student Name</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Parent Contact</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Total Classes (Last 30D)</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Present</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Attendance Rate</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-6 py-4"><div className="h-6 bg-slate-100 rounded-full w-20" /></td>
                    <td className="px-6 py-4"><div className="h-6 bg-slate-100 rounded w-28 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="inline-flex items-center justify-center w-14 h-14 mb-4 rounded-full bg-slate-50 text-slate-400">
                      <HelpCircle size={24} />
                    </div>
                    <p className="text-base font-bold text-slate-800">No students found</p>
                    <p className="text-xs font-semibold text-slate-400 mt-1">There are no students with attendance below the risk threshold.</p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const rate = student.attendancePercentage;
                  const isCritical = rate < 50;

                  return (
                    <tr key={student.student_id} className="hover:bg-slate-50/40 transition-colors group">
                      {/* Name */}
                      <td className="px-6 py-4.5">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border",
                            isCritical 
                              ? "bg-rose-50 border-rose-100 text-rose-600" 
                              : "bg-amber-50 border-amber-100 text-amber-600"
                          )}>
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-sm font-bold text-slate-900 block group-hover:text-rose-600 transition-colors">{student.name}</span>
                            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">ID: {student.student_id.substring(0, 8)}...</span>
                          </div>
                        </div>
                      </td>

                      {/* Parent Contact */}
                      <td className="px-6 py-4.5">
                        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                          <Phone size={12} className="text-slate-400" />
                          {student.phone ? `+${student.phone}` : 'No phone registered'}
                        </span>
                      </td>

                      {/* Total Classes */}
                      <td className="px-6 py-4.5 text-xs font-bold text-slate-700">
                        {student.total}
                      </td>

                      {/* Present */}
                      <td className="px-6 py-4.5 text-xs font-bold text-slate-700">
                        {student.present}
                      </td>

                      {/* Rate */}
                      <td className="px-6 py-4.5">
                        <span className={cn(
                          "inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border shadow-sm",
                          isCritical
                            ? "bg-rose-50 border-rose-100 text-rose-600 shadow-rose-50/50"
                            : "bg-amber-50 border-amber-100 text-amber-600 shadow-amber-50/50"
                        )}>
                          {rate}%
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {student.phone && (
                            <button
                              onClick={() => handleWhatsApp(student)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-xs font-bold rounded-xl border border-emerald-100 transition-colors shadow-sm shadow-emerald-50"
                              title="Message parent via WhatsApp"
                            >
                              <MessageSquare size={13} />
                              WhatsApp
                            </button>
                          )}
                          <button
                            onClick={() => navigate(`/students/${student.student_id}`)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold rounded-xl border border-slate-200 transition-colors shadow-sm"
                          >
                            <ExternalLink size={13} />
                            Profile
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AtRiskStudentsPage;
