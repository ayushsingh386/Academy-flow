import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { fetchWithAuth } from '../lib/api';
import { cn } from '../lib/utils';
import { 
  Send, AlertCircle, Clock, Calendar, Search, 
  Plus, Trash2, Edit, RefreshCw, MoreVertical, 
  CheckCircle, List, Phone, Mail, User, Users, Info, X
} from 'lucide-react';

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
  enrolled_at: string;
  updated_at: string;
}

interface ReminderLog {
  id: string;
  enrollment_id: string;
  student_name: string;
  mobile: string;
  reminder_type: '7_days' | '3_days' | 'due_today' | 'overdue';
  whatsapp_message_id: string | null;
  status: 'sent' | 'failed' | 'skipped';
  error_message: string | null;
  sent_at: string;
}

interface DashboardStats {
  sentToday: number;
  failed: number;
  overdue: number;
  dueThisWeek: number;
}

const FeeRemindersPage: React.FC = () => {
  const { academy } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'enrollments' | 'logs'>('enrollments');
  const [enrollmentFilter, setEnrollmentFilter] = useState<'ALL' | 'PAID' | 'UNPAID' | 'OVERDUE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [logs, setLogs] = useState<ReminderLog[]>([]);
  const [stats, setStats] = useState<DashboardStats>({ sentToday: 0, failed: 0, overdue: 0, dueThisWeek: 0 });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Modals state
  const [isEnrollmentModalOpen, setIsEnrollmentModalOpen] = useState(false);
  const [editingEnrollment, setEditingEnrollment] = useState<StudentEnrollment | null>(null);
  const [isTriggerModalOpen, setIsTriggerModalOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState<StudentEnrollment | null>(null);
  
  // Action menus state
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formMobile, setFormMobile] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formProgram, setFormProgram] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formPaid, setFormPaid] = useState(false);
  
  // Manual trigger state
  const [manualReminderType, setManualReminderType] = useState<'7_days' | '3_days' | 'due_today' | 'overdue'>('due_today');
  const [sendingManual, setSendingManual] = useState(false);

  // Fetch Stats
  const loadStats = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/admin/fee-reminders/stats');
      if (res) {
        setStats(res);
      }
    } catch (err: any) {
      console.error('Failed to load stats:', err);
    }
  }, []);

  // Fetch Enrollments
  const loadEnrollments = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/admin/fee-reminders/enrollments');
      if (res) {
        setEnrollments(res);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to load enrollments', 'error');
    }
  }, [toast]);

  // Fetch Logs
  const loadLogs = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/admin/fee-reminders/logs');
      if (res) {
        setLogs(res);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to load reminder logs', 'error');
    }
  }, [toast]);

  const refreshData = async () => {
    if (!academy) return;
    setRefreshing(true);
    await Promise.all([loadStats(), loadEnrollments(), loadLogs()]);
    setRefreshing(false);
  };

  useEffect(() => {
    if (academy) {
      setLoading(true);
      refreshData().then(() => setLoading(false));
    }
  }, [academy]);

  // Handle Enrollment Form Submit
  const handleEnrollmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formMobile || !formProgram || !formAmount || !formDueDate) {
      toast('Please fill in all required fields.', 'error');
      return;
    }

    const payload = {
      student_name: formName,
      mobile: formMobile,
      email: formEmail || null,
      program: formProgram,
      fee_amount: Number(formAmount),
      fee_due_date: formDueDate,
      fee_paid: formPaid
    };

    try {
      if (editingEnrollment) {
        await fetchWithAuth(`/admin/fee-reminders/enrollments/${editingEnrollment.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        toast('Enrollment details updated successfully.', 'success');
      } else {
        await fetchWithAuth('/admin/fee-reminders/enrollments', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        toast('New enrollment fee record created.', 'success');
      }
      setIsEnrollmentModalOpen(false);
      refreshData();
    } catch (err: any) {
      toast(err.message || 'Failed to save enrollment', 'error');
    }
  };

  // Open Edit Enrollment Modal
  const openEditModal = (enrollment: StudentEnrollment) => {
    setEditingEnrollment(enrollment);
    setFormName(enrollment.student_name);
    setFormMobile(enrollment.mobile);
    setFormEmail(enrollment.email || '');
    setFormProgram(enrollment.program);
    setFormAmount(String(enrollment.fee_amount));
    setFormDueDate(enrollment.fee_due_date);
    setFormPaid(enrollment.fee_paid);
    setIsEnrollmentModalOpen(true);
    setActiveMenuId(null);
  };

  // Open Add Modal
  const openAddModal = () => {
    setEditingEnrollment(null);
    setFormName('');
    setFormMobile('');
    setFormEmail('');
    setFormProgram('');
    setFormAmount('');
    setFormDueDate(new Date().toISOString().split('T')[0]);
    setFormPaid(false);
    setIsEnrollmentModalOpen(true);
    setActiveMenuId(null);
  };

  // Delete Enrollment
  const handleDeleteEnrollment = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the enrollment for "${name}"?`)) return;
    try {
      await fetchWithAuth(`/admin/fee-reminders/enrollments/${id}`, {
        method: 'DELETE'
      });
      toast('Enrollment deleted successfully.', 'success');
      refreshData();
    } catch (err: any) {
      toast(err.message || 'Failed to delete enrollment', 'error');
    }
    setActiveMenuId(null);
  };

  // Open Manual Trigger Modal
  const openTriggerModal = (enrollment: StudentEnrollment) => {
    setSelectedEnrollment(enrollment);
    
    // Auto-select type based on due date
    const today = new Date().toISOString().split('T')[0];
    if (enrollment.fee_due_date < today) {
      setManualReminderType('overdue');
    } else if (enrollment.fee_due_date === today) {
      setManualReminderType('due_today');
    } else {
      setManualReminderType('3_days');
    }

    setIsTriggerModalOpen(true);
    setActiveMenuId(null);
  };

  // Send Manual Reminder
  const handleSendManualReminder = async () => {
    if (!selectedEnrollment) return;
    setSendingManual(true);
    try {
      await fetchWithAuth('/admin/fee-reminders/trigger', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: selectedEnrollment.id,
          reminderType: manualReminderType
        })
      });
      toast(`Manual WhatsApp reminder successfully sent to ${selectedEnrollment.student_name}.`, 'success');
      setIsTriggerModalOpen(false);
      refreshData();
    } catch (err: any) {
      toast(err.message || 'Failed to send reminder', 'error');
    } finally {
      setSendingManual(false);
    }
  };

  // Filters calculation
  const filteredEnrollments = enrollments.filter(e => {
    // 1. Search term match
    const matchSearch = e.student_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        e.mobile.includes(searchTerm);
    if (!matchSearch) return false;

    // 2. Status match
    const today = new Date().toISOString().split('T')[0];
    if (enrollmentFilter === 'PAID') return e.fee_paid;
    if (enrollmentFilter === 'UNPAID') return !e.fee_paid;
    if (enrollmentFilter === 'OVERDUE') return !e.fee_paid && e.fee_due_date < today;
    return true;
  });

  const filteredLogs = logs.filter(l => {
    return l.student_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
           l.mobile.includes(searchTerm);
  });

  const getReminderLabel = (type: string) => {
    switch (type) {
      case '7_days': return '7 Days Warning';
      case '3_days': return '3 Days Warning';
      case 'due_today': return 'Due Today';
      case 'overdue': return 'Overdue';
      default: return type;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto min-h-screen">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 relative z-10">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Fee Reminder Automation</h1>
          <p className="text-xs text-slate-500 font-medium">
            Monitor automated reminders, inspect WhatsApp logs, and send manual overrides.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={refreshData}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-sm transition-all disabled:opacity-60"
          >
            <RefreshCw size={12} className={cn(refreshing && "animate-spin")} />
            Refresh
          </button>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold shadow-sm shadow-blue-500/10 transition-all"
          >
            <Plus size={14} strokeWidth={3} /> Add Enrollment
          </button>
        </div>
      </header>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 relative z-10">
        {[
          { label: 'Sent Today', value: stats.sentToday, icon: Send, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
          { label: 'Failed (Needs Attention)', value: stats.failed, icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-100' },
          { label: 'Overdue Fees', value: stats.overdue, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
          { label: 'Due This Week', value: stats.dueThisWeek, icon: Calendar, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100' }
        ].map((stat, i) => (
          <div key={i} className={cn("p-4 rounded-xl bg-white border shadow-sm flex items-center gap-4", stat.border)}>
            <div className={cn("p-2.5 rounded-lg shrink-0", stat.bg, stat.color)}>
              <stat.icon size={20} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">{stat.label}</p>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Main Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Toggle Nav */}
        <div className="flex border-b border-slate-100 bg-slate-50/20">
          <button
            onClick={() => { setActiveTab('enrollments'); setSearchTerm(''); }}
            className={cn(
              "px-5 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2",
              activeTab === 'enrollments'
                ? "border-blue-600 text-blue-600 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50/50"
            )}
          >
            <Users size={14} /> Enrollments ({enrollments.length})
          </button>
          <button
            onClick={() => { setActiveTab('logs'); setSearchTerm(''); }}
            className={cn(
              "px-5 py-3.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2",
              activeTab === 'logs'
                ? "border-blue-600 text-blue-600 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50/50"
            )}
          >
            <List size={14} /> WhatsApp Logs ({logs.length})
          </button>
        </div>

        {/* Compact Controls */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          {activeTab === 'enrollments' ? (
            <div className="flex gap-1 p-1 bg-slate-200/50 rounded-lg w-full sm:w-auto">
              {(['ALL', 'PAID', 'UNPAID', 'OVERDUE'] as const).map(filter => (
                <button
                  key={filter}
                  onClick={() => setEnrollmentFilter(filter)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                    enrollmentFilter === filter 
                      ? "bg-white text-blue-600 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-slate-500 text-xs font-medium flex items-center gap-1.5 py-1.5">
              <Info size={13} className="text-slate-400" />
              Showing message history synced to Google Sheets in real time.
            </div>
          )}

          <div className="relative w-full sm:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500" size={14} />
            <input
              type="text"
              placeholder={activeTab === 'enrollments' ? "Search student or mobile..." : "Search log by student..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all font-medium placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Data List */}
        <div className="min-h-[350px]">
          {activeTab === 'enrollments' ? (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="bg-white border-b border-slate-200">
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student Name</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Info</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Program</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Amount</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Due Date</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-28" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-36" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-20" /></td>
                          <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-16" /></td>
                          <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded w-8 ml-auto" /></td>
                        </tr>
                      ))
                    ) : filteredEnrollments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-16 text-center">
                          <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50 text-slate-400">
                            <Users size={20} />
                          </div>
                          <p className="text-sm font-semibold text-slate-900">No Student Enrollments Found</p>
                          <p className="text-xs text-slate-500 mt-1">Adjust filters or create a new student enrollment record.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredEnrollments.map((student, idx) => {
                        const isLastRow = idx >= filteredEnrollments.length - 2;
                        const today = new Date().toISOString().split('T')[0];
                        const isOverdue = !student.fee_paid && student.fee_due_date < today;

                        return (
                          <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 font-bold text-xs">
                                  {student.student_name.charAt(0).toUpperCase()}
                                </div>
                                <span className="text-xs font-semibold text-slate-900">{student.student_name}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[11px] font-medium text-slate-700 flex items-center gap-1">
                                  <Phone size={10} className="text-slate-400" />
                                  +{student.mobile}
                                </span>
                                {student.email && (
                                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                    <Mail size={10} className="text-slate-300" />
                                    {student.email}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="text-xs font-semibold text-slate-600 bg-slate-100/75 border border-slate-200/50 px-2 py-0.5 rounded-md">
                                {student.program}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs font-bold text-slate-900">
                              ₹{Number(student.fee_amount).toLocaleString('en-IN')}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                              {new Date(student.fee_due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </td>
                            <td className="px-5 py-3.5">
                              {student.fee_paid ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-full">
                                  <CheckCircle size={10} /> Paid
                                </span>
                              ) : isOverdue ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-100 px-2 py-1 rounded-full">
                                  <AlertCircle size={10} /> Overdue
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full">
                                  <Clock size={10} /> Unpaid
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right relative">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openTriggerModal(student)}
                                  className="px-2 py-1 rounded border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 text-[10px] font-bold transition-all"
                                >
                                  Send Now
                                </button>
                                <div className="relative">
                                  <button
                                    onClick={() => setActiveMenuId(activeMenuId === student.id ? null : student.id)}
                                    className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                                  >
                                    <MoreVertical size={14} />
                                  </button>

                                  {activeMenuId === student.id && (
                                    <>
                                      <div className="fixed inset-0 z-[100]" onClick={() => setActiveMenuId(null)} />
                                      <div className={cn(
                                        "absolute right-0 w-32 bg-white rounded-lg border border-slate-200 shadow-lg py-1 z-[110] text-left",
                                        isLastRow ? "bottom-full mb-1" : "top-full mt-1"
                                      )}>
                                        <button
                                          onClick={() => openEditModal(student)}
                                          className="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                        >
                                          <Edit size={12} /> Edit Details
                                        </button>
                                        <button
                                          onClick={() => handleDeleteEnrollment(student.id, student.student_name)}
                                          className="w-full px-3 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50/50 flex items-center gap-2"
                                        >
                                          <Trash2 size={12} /> Delete Record
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <div key={i} className="p-4 animate-pulse space-y-3">
                      <div className="flex justify-between items-center">
                        <div className="h-4 bg-slate-100 rounded w-24" />
                        <div className="h-5 bg-slate-100 rounded-full w-16" />
                      </div>
                      <div className="h-4 bg-slate-100 rounded w-32" />
                      <div className="h-4 bg-slate-100 rounded w-20" />
                    </div>
                  ))
                ) : filteredEnrollments.length === 0 ? (
                  <div className="px-4 py-16 text-center text-slate-500 text-xs">
                    No Student Enrollments Found
                  </div>
                ) : (
                  filteredEnrollments.map((student) => {
                    const today = new Date().toISOString().split('T')[0];
                    const isOverdue = !student.fee_paid && student.fee_due_date < today;

                    return (
                      <div key={student.id} className="p-4 bg-white space-y-3 relative">
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs shrink-0">
                              {student.student_name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-900 truncate">{student.student_name}</h4>
                              <p className="text-[10px] font-semibold text-slate-500 truncate">{student.program}</p>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-1 shrink-0">
                            {student.fee_paid ? (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-full">
                                Paid
                              </span>
                            ) : isOverdue ? (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded-full">
                                Overdue
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded-full">
                                Unpaid
                              </span>
                            )}
                            
                            <div className="relative">
                              <button
                                onClick={() => setActiveMenuId(activeMenuId === student.id ? null : student.id)}
                                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                              >
                                <MoreVertical size={14} />
                              </button>
                              
                              {activeMenuId === student.id && (
                                <>
                                  <div className="fixed inset-0 z-[100]" onClick={() => setActiveMenuId(null)} />
                                  <div className="absolute right-0 w-32 bg-white rounded-lg border border-slate-200 shadow-lg py-1 z-[110] text-left bottom-full mb-1">
                                    <button
                                      onClick={() => openEditModal(student)}
                                      className="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                    >
                                      <Edit size={12} /> Edit Details
                                    </button>
                                    <button
                                      onClick={() => handleDeleteEnrollment(student.id, student.student_name)}
                                      className="w-full px-3 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                    >
                                      <Trash2 size={12} /> Delete
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
                          <div>
                            <span className="text-slate-400 font-semibold block uppercase text-[8px] tracking-wider mb-0.5">Amount</span>
                            <span className="font-bold text-slate-900">₹{Number(student.fee_amount).toLocaleString('en-IN')}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 font-semibold block uppercase text-[8px] tracking-wider mb-0.5">Due Date</span>
                            <span className="font-semibold text-slate-700">
                              {new Date(student.fee_due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 text-[11px] text-slate-600 pt-1">
                          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                            <Phone size={10} className="text-slate-400" />
                            +{student.mobile}
                          </span>
                          {student.email && (
                            <span className="flex items-center gap-1.5 text-slate-500">
                              <Mail size={10} className="text-slate-400" />
                              {student.email}
                            </span>
                          )}
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            onClick={() => openTriggerModal(student)}
                            className="w-full px-3 py-1.5 rounded-lg border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold transition-all text-center"
                          >
                            Send Now
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="bg-white border-b border-slate-200">
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student Name</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mobile Number</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Type</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">WhatsApp ID</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Details</th>
                      <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Sent At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-28" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                          <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-16" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-28" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                          <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-20 ml-auto" /></td>
                        </tr>
                      ))
                    ) : filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-16 text-center">
                          <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50 text-slate-400">
                            <List size={20} />
                          </div>
                          <p className="text-sm font-semibold text-slate-900">No Notification Logs Found</p>
                          <p className="text-xs text-slate-500 mt-1">Logs are automatically populated whenever reminders are sent.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-3.5 text-xs font-bold text-slate-900">{log.student_name}</td>
                          <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">+{log.mobile}</td>
                          <td className="px-5 py-3.5">
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                              {getReminderLabel(log.reminder_type)}
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            {log.status === 'sent' ? (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-full">
                                Sent
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-100 px-2 py-1 rounded-full">
                                Failed
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-semibold text-slate-500 font-mono">
                            {log.whatsapp_message_id ? log.whatsapp_message_id.substring(0, 15) + '...' : 'N/A'}
                          </td>
                          <td className="px-5 py-3.5 max-w-[200px] truncate text-[11px] font-medium text-slate-600">
                            {log.error_message ? (
                              <span className="text-rose-600 font-semibold" title={log.error_message}>{log.error_message}</span>
                            ) : (
                              <span className="text-slate-400">Delivered successfully</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right text-xs font-semibold text-slate-500">
                            {new Date(log.sent_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {loading ? (
                  [...Array(3)].map((_, i) => (
                    <div key={i} className="p-4 animate-pulse space-y-2">
                      <div className="h-4 bg-slate-100 rounded w-24" />
                      <div className="h-4 bg-slate-100 rounded w-32" />
                      <div className="h-4 bg-slate-100 rounded w-16" />
                    </div>
                  ))
                ) : filteredLogs.length === 0 ? (
                  <div className="px-4 py-16 text-center text-slate-500 text-xs">
                    No Logs Found
                  </div>
                ) : (
                  filteredLogs.map((log) => (
                    <div key={log.id} className="p-4 bg-white space-y-2.5">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{log.student_name}</h4>
                          <span className="text-[10px] text-slate-400">+{log.mobile}</span>
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded-md shrink-0">
                          {getReminderLabel(log.reminder_type)}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-[11px] pt-1.5 border-t border-slate-50">
                        <div>
                          <span className="text-slate-400 font-semibold block uppercase text-[8px] tracking-wider mb-0.5">Status</span>
                          {log.status === 'sent' ? (
                            <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-full">
                              Sent
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded-full">
                              Failed
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 font-semibold block uppercase text-[8px] tracking-wider mb-0.5">Sent At</span>
                          <span className="font-semibold text-slate-600">
                            {new Date(log.sent_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                      </div>

                      {log.error_message && (
                        <div className="p-2 bg-rose-50 border border-rose-100 rounded text-[10px] text-rose-600 font-semibold break-words">
                          Error: {log.error_message}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* --- ADD / EDIT ENROLLMENT DIALOG --- */}
      {isEnrollmentModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full relative z-[210] overflow-hidden">
            <header className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                {editingEnrollment ? 'Edit Fee Details' : 'New Fee Enrollment'}
              </h3>
              <button 
                onClick={() => setIsEnrollmentModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X size={16} />
              </button>
            </header>
            
            <form onSubmit={handleEnrollmentSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Student Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Ayush Singh"
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input
                      type="text"
                      required
                      value={formMobile}
                      onChange={(e) => setFormMobile(e.target.value)}
                      placeholder="919876543210"
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                    />
                  </div>
                  <span className="text-[9px] text-slate-400 font-semibold mt-0.5 block">Include country code (e.g. 91)</span>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input
                      type="email"
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="parent@mail.com"
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Program <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formProgram}
                  onChange={(e) => setFormProgram(e.target.value)}
                  placeholder="e.g. Beginner Chess Batch A"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Fee Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="2500"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all font-medium text-slate-700"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <input
                  type="checkbox"
                  id="formPaid"
                  checked={formPaid}
                  onChange={(e) => setFormPaid(e.target.checked)}
                  className="rounded border-slate-200 text-blue-600 focus:ring-blue-500/20"
                />
                <label htmlFor="formPaid" className="text-xs font-semibold text-slate-700 selection:bg-transparent cursor-pointer">
                  Mark as Paid (Disables auto-reminders)
                </label>
              </div>

              <footer className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEnrollmentModalOpen(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                >
                  Save Record
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* --- MANUAL TRIGGER OVERRIDE DIALOG --- */}
      {isTriggerModalOpen && selectedEnrollment && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-sm w-full relative z-[210] overflow-hidden">
            <header className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Send Manual Reminder
              </h3>
              <button 
                onClick={() => setIsTriggerModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X size={16} />
              </button>
            </header>

            <div className="p-4 space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Student:</span>
                  <span className="text-slate-700 font-bold">{selectedEnrollment.student_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Mobile:</span>
                  <span className="text-slate-700 font-bold">+{selectedEnrollment.mobile}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Amount:</span>
                  <span className="text-slate-700 font-bold">₹{selectedEnrollment.fee_amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold">Due Date:</span>
                  <span className="text-slate-700 font-bold">{new Date(selectedEnrollment.fee_due_date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Choose Reminder template
                </label>
                <select
                  value={manualReminderType}
                  onChange={(e) => setManualReminderType(e.target.value as any)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-semibold text-slate-700"
                >
                  <option value="7_days">7-Day Upcoming Warning</option>
                  <option value="3_days">3-Day Urgent Warning</option>
                  <option value="due_today">Due Today Alert</option>
                  <option value="overdue">Overdue suspension notice</option>
                </select>
              </div>

              <footer className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  onClick={() => setIsTriggerModalOpen(false)}
                  disabled={sendingManual}
                  className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendManualReminder}
                  disabled={sendingManual}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {sendingManual ? 'Sending...' : (
                    <>
                      <Send size={12} /> Send template
                    </>
                  )}
                </button>
              </footer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeeRemindersPage;
