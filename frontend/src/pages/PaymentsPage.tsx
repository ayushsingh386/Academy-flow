import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { 
  CreditCard, ArrowUpRight, Clock, Search, 
  MoreVertical, Download, IndianRupee, 
  AlertCircle, CheckCircle, Bell, Plus, Zap,
  Trash2, Calendar, Loader2, Edit
} from 'lucide-react';
import { fetchWithAuth, getCachedData } from '../lib/api';
import AutomatedBillingModal from '../components/AutomatedBillingModal';
import InvoiceModal from '../components/InvoiceModal';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface Payment {
  id: string;
  student_id: string;
  studentName: string;
  amount: number;
  dueDate: string;
  paymentDate: string | null;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'REFUNDED';
  reference_id: string | null;
  invoice_url?: string;
  notes?: string | null;
}

const PaymentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { academy } = useAuth();
  
  const cachedPayments = getCachedData<any[]>('/payments');
  const [payments, setPayments] = useState<Payment[]>(() => {
    if (cachedPayments) {
      return cachedPayments.map((p: any) => ({
        id: p.id,
        student_id: p.student_id,
        studentName: p.students?.name || 'Unknown Student',
        amount: Number(p.amount),
        dueDate: p.due_date,
        paymentDate: p.payment_date,
        status: p.status === 'COMPLETED' ? 'PAID' : p.status,
        reference_id: p.reference_id,
        invoice_url: p.invoice_url,
        notes: p.notes
      }));
    }
    return [];
  });
  const [loading, setLoading] = useState(!cachedPayments);
  const { toast } = useToast();
  
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'OVERDUE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isAutoModalOpen, setIsAutoModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (activeMenuId) {
      const handleClose = () => {
        setActiveMenuId(null);
        setMenuRect(null);
      };
      window.addEventListener('scroll', handleClose, true);
      window.addEventListener('resize', handleClose);
      return () => {
        window.removeEventListener('scroll', handleClose, true);
        window.removeEventListener('resize', handleClose);
      };
    }
  }, [activeMenuId]);

  const [error, setError] = useState<string | null>(null);
  const [sendingAll, setSendingAll] = useState(false);
  const sortOrder = 'desc';

  const handleOpenAddModal = () => {
    navigate('/payments/add');
  };

  const handleOpenEditModal = (payment: Payment) => {
    navigate(`/payments/${payment.id}/edit`);
  };

  const loadPayments = useCallback(async () => {
    if (!academy) return;
    try {
      if (!getCachedData('/payments')) {
        setLoading(true);
      }
      const data = await fetchWithAuth('/payments');
      const mapped = (data || []).map((p: any) => ({
        id: p.id,
        student_id: p.student_id,
        studentName: p.students?.name || 'Unknown Student',
        amount: Number(p.amount),
        dueDate: p.due_date,
        paymentDate: p.payment_date,
        status: p.status === 'COMPLETED' ? 'PAID' : p.status,
        reference_id: p.reference_id,
        invoice_url: p.invoice_url,
        notes: p.notes
      }));
      setPayments(mapped);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred';
      setError(message);
      toast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, toast]);

  useEffect(() => {
    if (academy) loadPayments();
  }, [academy, loadPayments]);

  const handleSendReminder = async (payment: Payment) => {
    try {
      await fetchWithAuth(`/payments/${payment.id}/remind`, { method: 'POST' });
      toast(`Reminder sent to ${payment.studentName}.`, 'success');
      setActiveMenuId(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to send reminder', 'error');
    }
  };

  const handleSendAllReminders = async () => {
    if (!window.confirm("Are you sure you want to send WhatsApp reminders to all parents of pending/overdue payments?")) return;
    try {
      setSendingAll(true);
      await fetchWithAuth('/payments/remind-all', { method: 'POST' });
      toast("All pending payment reminders triggered successfully.", "success");
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : "Failed to trigger reminders", "error");
    } finally {
      setSendingAll(false);
    }
  };

  const updatePaymentStatus = async (id: string, newStatus: string) => {
    try {
      await fetchWithAuth(`/payments/${id}/status`, { 
        method: 'PATCH', 
        body: JSON.stringify({ status: newStatus }) 
      });
      loadPayments();
      setActiveMenuId(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const handleDeletePayment = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this payment record?")) return;
    try {
      await fetchWithAuth(`/payments/${id}`, { method: 'DELETE' });
      loadPayments();
      setActiveMenuId(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to delete payment', 'error');
    }
  };

  const filteredPayments = payments
    .filter(p => activeFilter === 'ALL' || p.status === activeFilter)
    .filter(p => p.studentName.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      const dateA = new Date(a.dueDate).getTime();
      const dateB = new Date(b.dueDate).getTime();
      return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

  const getStatusStyle = (status: string) => {
    switch(status) {
      case 'PAID': return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20';
      case 'PENDING': return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'OVERDUE': return 'bg-rose-500/10 text-rose-600 border-rose-500/20';
      default: return 'bg-slate-500/10 text-slate-600 border-slate-500/20';
    }
  };

  const totalCollected = payments.filter(p => p.status === 'PAID').reduce((sum, p) => sum + p.amount, 0);
  const totalPending = payments.filter(p => p.status === 'PENDING' || p.status === 'OVERDUE').reduce((sum, p) => sum + p.amount, 0);
  const totalOverdue = payments.filter(p => p.status === 'OVERDUE').reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="relative min-h-screen pb-16 w-full animate-in fade-in duration-500">
      {/* Background ambient glows - made smaller and less intense */}
      <div className="fixed top-0 left-1/4 w-[300px] h-[300px] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />
      
      {/* Header Section */}
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <CreditCard size={20} strokeWidth={2.5} />
            </div>
            Payments
          </h1>
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border self-start sm:self-auto",
            academy?.notification_prefs?.whatsapp
              ? "bg-green-50 text-green-600 border-green-100"
              : "bg-amber-50 text-amber-600 border-amber-100"
          )}>
            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", academy?.notification_prefs?.whatsapp ? "bg-green-500 animate-pulse" : "bg-amber-500")} />
            Auto-Reminders: {academy?.notification_prefs?.whatsapp ? "Active" : "Inactive"}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={handleSendAllReminders}
            disabled={sendingAll || !payments.some(p => p.status === 'PENDING' || p.status === 'OVERDUE')}
            className="flex items-center gap-2 px-4 py-2 text-xs bg-indigo-50 text-indigo-600 rounded-lg font-bold hover:bg-indigo-100 transition-all border border-indigo-100 shadow-sm disabled:opacity-50 disabled:bg-slate-50 disabled:text-slate-400 disabled:border-slate-200"
          >
            {sendingAll ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
            Remind All Pending
          </button>
          <button 
            onClick={() => setIsAutoModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-xs bg-white text-amber-600 rounded-lg font-bold hover:bg-amber-50 transition-all border border-slate-200 shadow-sm"
          >
            <Zap size={14} className="fill-amber-500" /> Auto Billing
          </button>
          <button 
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md"
          >
            <Plus size={14} strokeWidth={3} /> Record Payment
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-6 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-rose-600 text-sm font-semibold relative z-10">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Stats Cards - Compact Mode */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 relative z-10">
        {[
          { label: 'Collected', value: totalCollected, icon: ArrowUpRight, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-100' },
          { label: 'Pending', value: totalPending, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
          { label: 'Overdue', value: totalOverdue, icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-100' }
        ].map((stat, i) => (
          <div key={i} className={cn("p-4 rounded-xl bg-white border shadow-sm flex items-center gap-4", stat.border)}>
            <div className={cn("p-2.5 rounded-lg shrink-0", stat.bg, stat.color)}>
              <stat.icon size={20} strokeWidth={2.5} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">{stat.label}</p>
              <h3 className="text-xl font-bold tracking-tight text-slate-900 flex items-center">
                <IndianRupee size={16} className="mr-0.5 text-slate-400" />
                {stat.value.toLocaleString()}
              </h3>
            </div>
          </div>
        ))}
      </div>

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-slate-200/50 rounded-lg w-full sm:w-auto">
            {(['ALL', 'PAID', 'PENDING', 'OVERDUE'] as const).map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                  activeFilter === filter 
                    ? "bg-white text-blue-600 shadow-sm" 
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                )}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500" size={14} />
            <input
              type="text"
              placeholder="Search student..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all font-medium placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* List Grid Data */}
        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student</th>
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
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-20" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-20" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-md w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                      <CreditCard size={20} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">No Payments Found</p>
                    <p className="text-xs text-slate-500 mt-1">Adjust filters or create a new record.</p>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs shrink-0">
                            {p.studentName.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm font-bold text-slate-900">{p.studentName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center text-sm font-bold text-slate-900">
                          <IndianRupee size={14} className="mr-0.5 text-slate-400" />
                          {p.amount.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center text-xs font-semibold text-slate-600 gap-1.5">
                          <Calendar size={12} className="text-slate-400" />
                          {p.dueDate}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border gap-1.5", getStatusStyle(p.status))}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                          {p.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right relative">
                        <button 
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            if (activeMenuId === p.id) {
                              setActiveMenuId(null);
                              setMenuRect(null);
                            } else {
                              setActiveMenuId(p.id);
                              setMenuRect(rect);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all cursor-pointer"
                        >
                          <MoreVertical size={16} />
                        </button>
 
                        {activeMenuId === p.id && menuRect && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => { setActiveMenuId(null); setMenuRect(null); }} />
                            <div 
                              className="fixed w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left"
                              style={{
                                left: `${Math.min(window.innerWidth - 208, Math.max(16, menuRect.right - 192))}px`,
                                top: `${menuRect.bottom + 4 + 220 > window.innerHeight 
                                  ? menuRect.top - 220 - 4 
                                  : menuRect.bottom + 4}px`
                              }}
                            >
                              <button 
                                onClick={() => { setSelectedPayment(p); setIsInvoiceModalOpen(true); setActiveMenuId(null); setMenuRect(null); }}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Download size={14} className="text-slate-400" /> Get Invoice
                              </button>
                              
                              {p.invoice_url && (
                                <a 
                                  href={p.invoice_url} target="_blank" rel="noreferrer"
                                  onClick={() => { setActiveMenuId(null); setMenuRect(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Zap size={14} className="text-amber-500 fill-amber-500" /> Swipe Link
                                </a>
                              )}

                              {p.status !== 'PAID' && (
                                <>
                                  <button 
                                    onClick={() => { handleOpenEditModal(p); setActiveMenuId(null); setMenuRect(null); }}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Edit size={14} className="text-slate-400" /> Edit Details
                                  </button>
                                  <button 
                                    onClick={() => { handleSendReminder(p); setActiveMenuId(null); setMenuRect(null); }}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Bell size={14} className="text-indigo-500" /> Send Reminder
                                  </button>
                                  <button 
                                    onClick={() => { updatePaymentStatus(p.id, 'PAID'); setActiveMenuId(null); setMenuRect(null); }}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <CheckCircle size={14} /> Mark as Paid
                                  </button>
                                </>
                              )}
                              
                              {p.status === 'PAID' && (
                                <button 
                                  onClick={() => { updatePaymentStatus(p.id, 'PENDING'); setActiveMenuId(null); setMenuRect(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Clock size={14} /> Revert to Pending
                                </button>
                              )}
                              
                              <div className="h-px bg-slate-100 my-1 mx-2" />
                              <button 
                                onClick={() => { handleDeletePayment(p.id); setActiveMenuId(null); setMenuRect(null); }}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AutomatedBillingModal isOpen={isAutoModalOpen} onClose={() => setIsAutoModalOpen(false)} onSuccess={() => { setIsAutoModalOpen(false); loadPayments(); }} />
      <InvoiceModal isOpen={isInvoiceModalOpen} onClose={() => setIsInvoiceModalOpen(false)} payment={selectedPayment} academyName={academy?.academy_name} />
    </div>
  );
};

export default PaymentsPage;
