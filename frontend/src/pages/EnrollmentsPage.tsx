import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft, Plus, Search, MoreVertical,
  Edit, Trash2, CheckCircle, Clock, AlertCircle,
  Phone, Mail, User, HelpCircle, FileSpreadsheet
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface StudentEnrollment {
  id: string;
  student_name: string;
  mobile: string;
  email: string | null;
  program: string;
  fee_amount: number;
  fee_due_date: string;
  fee_paid: boolean;
  fee_paid_at: string | null;
  student_id?: string | null;
  level?: string | null;
  branch_id?: string | null;
  coach_id?: string | null;
  enrolling_person?: string | null;
  enrolled_at: string;
  updated_at: string;
  billing_mode?: string | null;
  student?: { id: string; name: string; is_archived?: boolean } | null;
  branch?: { id: string; name: string } | null;
  coach?: { id: string; name: string } | null;
}

const EnrollmentsPage: React.FC = () => {
  const { academy } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'archived'>('active');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null);

  const loadEnrollments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchWithAuth('/admin/fee-reminders/enrollments');
      if (res) {
        setEnrollments(res);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to load enrollments', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (academy) {
      loadEnrollments();
    }
  }, [academy, loadEnrollments]);

  // Tab Filtering
  const tabFilteredEnrollments = useMemo(() => {
    return enrollments.filter(e => {
      const isArchived = e.student?.is_archived === true;
      if (activeTab === 'active') return !isArchived;
      if (activeTab === 'archived') return isArchived;
      return true;
    });
  }, [enrollments, activeTab]);

  // Search Filtering
  const filteredEnrollments = useMemo(() => {
    if (!searchTerm.trim()) return tabFilteredEnrollments;
    const lower = searchTerm.toLowerCase();
    return tabFilteredEnrollments.filter(e => {
      const idMatch = e.id.toLowerCase().includes(lower);
      const nameMatch = e.student_name.toLowerCase().includes(lower);
      const programMatch = e.program.toLowerCase().includes(lower);
      const levelMatch = e.level ? e.level.toLowerCase().includes(lower) : false;
      const branchMatch = e.branch?.name ? e.branch.name.toLowerCase().includes(lower) : false;
      const coachMatch = e.coach?.name ? e.coach.name.toLowerCase().includes(lower) : false;

      return idMatch || nameMatch || programMatch || levelMatch || branchMatch || coachMatch;
    });
  }, [tabFilteredEnrollments, searchTerm]);

  // Tab counts
  const counts = useMemo(() => {
    let active = 0;
    let archived = 0;
    enrollments.forEach(e => {
      if (e.student?.is_archived === true) {
        archived++;
      } else {
        active++;
      }
    });
    return {
      all: enrollments.length,
      active,
      archived
    };
  }, [enrollments]);

  // Delete Enrollment Handler
  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the enrollment for "${name}"?`)) return;
    try {
      await fetchWithAuth(`/admin/fee-reminders/enrollments/${id}`, {
        method: 'DELETE'
      });
      toast('Enrollment deleted successfully.', 'success');
      loadEnrollments();
    } catch (err: any) {
      toast(err.message || 'Failed to delete enrollment', 'error');
    }
    setActiveMenuId(null);
  };

  // Export to CSV
  const handleExport = () => {
    if (filteredEnrollments.length === 0) {
      toast('No data to export', 'error');
      return;
    }
    const headers = ['Enrollment ID', 'Student Name', 'Mobile', 'Email', 'Program', 'Billing Mode', 'Level', 'Branch', 'Coach', 'Fee Amount', 'Due Date', 'Status'];
    const rows = filteredEnrollments.map(e => [
      e.id,
      e.student_name,
      e.mobile,
      e.email || '',
      e.program,
      e.billing_mode || 'N/A',
      e.level || '',
      e.branch?.name || '',
      e.coach?.name || '',
      e.fee_amount,
      e.fee_due_date,
      e.fee_paid ? 'Paid' : (e.fee_due_date < new Date().toISOString().split('T')[0] ? 'Overdue' : 'Unpaid')
    ]);

    const csvContent = "data:text/csv;charset=utf-8,"
      + [headers.join(','), ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `enrollments_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Enrollments exported successfully.', 'success');
  };

  const getLevelBadge = (level: string | null | undefined) => {
    switch (level) {
      case 'Beginner': return 'bg-blue-50 border-blue-100 text-blue-700';
      case 'Adv Beginner': return 'bg-cyan-50 border-cyan-100 text-cyan-700';
      case 'Intermediate': return 'bg-indigo-50 border-indigo-100 text-indigo-700';
      case 'Semi-Advance': return 'bg-violet-50 border-violet-100 text-violet-700';
      case 'Advance-A': return 'bg-purple-50 border-purple-100 text-purple-700';
      case 'Advance-B': return 'bg-fuchsia-50 border-fuchsia-100 text-fuchsia-700';
      case 'Expert': return 'bg-pink-50 border-pink-100 text-pink-700';
      case 'Master': return 'bg-rose-50 border-rose-100 text-rose-700';
      default: return 'bg-slate-50 border-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div>
        <button
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all"
        >
          <ChevronLeft size={16} />
          Back
        </button>
      </div>

      {/* Hero Banner Card */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary">
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-extrabold text-primary tracking-tight">Enrollments</h1>
            <p className="text-sm font-semibold text-slate-500 mt-2">
              Manage student enrollments and track registration status
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-teal-50 border border-teal-100 hover:bg-teal-100 text-teal-600 text-xs font-bold transition-all shadow-sm shadow-teal-50"
            >
              <FileSpreadsheet size={16} />
              Download Excel
            </button>
            <button
              onClick={() => navigate('/enrollments/new')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary hover:bg-primary/90 text-white text-xs font-bold transition-all shadow-lg shadow-primary/10"
            >
              <Plus size={16} strokeWidth={2.5} />
              New Enrollment
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden p-1.5 flex gap-1 w-fit">
        {[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'active', label: 'Active', count: counts.active },
          { id: 'archived', label: 'Archived', count: counts.archived }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all",
              activeTab === tab.id
                ? "bg-primary/10 text-primary shadow-sm"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            )}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Search and Counts Filter Container */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 space-y-4">
        {/* Search Input Box */}
        <div className="relative group max-w-2xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={18} />
          <input
            type="text"
            placeholder="Search enrollments by ID, student name, batch, or level..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-5 py-3.5 bg-slate-50/60 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
          />
        </div>

        {/* Showing statistics count info */}
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">
          <User size={14} className="text-slate-400" />
          Showing {filteredEnrollments.length} of {tabFilteredEnrollments.length} enrollments
        </div>

        {/* Main List Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Student Name</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Contact Info</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Program &amp; Mode</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Fee Amount</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Due Date</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-28" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-20" /></td>
                    <td className="px-6 py-4"><div className="h-6 bg-slate-100 rounded-full w-16" /></td>
                    <td className="px-6 py-4"><div className="h-6 bg-slate-100 rounded w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <div className="inline-flex items-center justify-center w-14 h-14 mb-4 rounded-full bg-slate-50 text-slate-400">
                      <HelpCircle size={24} />
                    </div>
                    <p className="text-base font-bold text-slate-800">No enrollments found</p>
                    <p className="text-xs font-semibold text-slate-400 mt-1">Adjust your search filters or register a new enrollment record.</p>
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((enrollment) => {
                  const today = new Date().toISOString().split('T')[0];
                  const isOverdue = !enrollment.fee_paid && enrollment.fee_due_date < today;

                  return (
                    <tr key={enrollment.id} className="hover:bg-slate-50/40 transition-colors group">
                      {/* Name & Avatar */}
                      <td className="px-6 py-4.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                            {enrollment.student_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-sm font-bold text-slate-900 block group-hover:text-primary transition-colors">{enrollment.student_name}</span>
                            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">ID: {enrollment.id.substring(0, 8)}...</span>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="px-6 py-4.5">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                            <Phone size={12} className="text-slate-400" />
                            +{enrollment.mobile}
                          </span>
                          {enrollment.email && (
                            <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
                              <Mail size={12} className="text-slate-300" />
                              {enrollment.email}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Program & Mode */}
                      <td className="px-6 py-4.5">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="text-xs font-bold text-slate-700 bg-slate-100/60 border border-slate-200/40 px-2 py-0.5 rounded-lg">
                            {enrollment.program}
                          </span>
                          <div className="flex gap-1.5 items-center">
                            {enrollment.billing_mode && (
                              <span className="text-[9px] font-bold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded uppercase tracking-wider">
                                {enrollment.billing_mode.replace('_', ' ')}
                              </span>
                            )}
                            {enrollment.level && (
                              <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded-md text-[8px] font-extrabold uppercase tracking-wider border", getLevelBadge(enrollment.level))}>
                                {enrollment.level}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Fee Amount */}
                      <td className="px-6 py-4.5 text-sm font-extrabold text-slate-950">
                        ₹{Number(enrollment.fee_amount).toLocaleString('en-IN')}
                      </td>

                      {/* Due Date */}
                      <td className="px-6 py-4.5 text-xs font-bold text-slate-600">
                        {new Date(enrollment.fee_due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4.5">
                        {enrollment.fee_paid ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-full text-[9px] font-extrabold uppercase tracking-widest shadow-sm shadow-emerald-50/50">
                            <CheckCircle size={10} strokeWidth={2.5} /> Paid
                          </span>
                        ) : isOverdue ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 border border-rose-100 text-rose-600 rounded-full text-[9px] font-extrabold uppercase tracking-widest shadow-sm shadow-rose-50/50">
                            <AlertCircle size={10} strokeWidth={2.5} /> Overdue
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-100 text-amber-600 rounded-full text-[9px] font-extrabold uppercase tracking-widest shadow-sm shadow-amber-50/50">
                            <Clock size={10} strokeWidth={2.5} /> Unpaid
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4.5 text-right relative">
                        <button
                          onClick={(e) => {
                            console.log("ACTIONS button clicked for enrollment id:", enrollment.id);
                            const rect = e.currentTarget.getBoundingClientRect();
                            console.log("Button rect coordinates:", rect);
                            if (activeMenuId === enrollment.id) {
                              setActiveMenuId(null);
                              setMenuRect(null);
                            } else {
                              setActiveMenuId(enrollment.id);
                              setMenuRect(rect);
                            }
                          }}
                          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100/50 rounded-xl transition-all border border-transparent hover:border-slate-100"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenuId === enrollment.id && menuRect && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => { setActiveMenuId(null); setMenuRect(null); }} />
                            <div
                              style={{
                                position: 'fixed',
                                top: `${menuRect.bottom + 4 + 100 > window.innerHeight
                                  ? menuRect.top - 100 - 4
                                  : menuRect.bottom + 4}px`,
                                left: `${Math.min(window.innerWidth - 160, Math.max(16, menuRect.right - 144))}px`,
                              }}
                              className="w-36 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left"
                            >
                              <button
                                onClick={() => { navigate(`/enrollments/${enrollment.id}/edit`); setActiveMenuId(null); setMenuRect(null); }}
                                className="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                              >
                                <Edit size={14} className="text-slate-400" /> Edit Details
                              </button>
                              <button
                                onClick={() => { handleDelete(enrollment.id, enrollment.student_name); setActiveMenuId(null); setMenuRect(null); }}
                                className="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50/60 flex items-center gap-2"
                              >
                                <Trash2 size={14} /> Delete Record
                              </button>
                            </div>
                          </>
                        )}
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

export default EnrollmentsPage;
