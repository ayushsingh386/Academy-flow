import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import { 
  CreditCard, ArrowUpRight, Clock, Search, 
  MoreVertical, Download, IndianRupee, 
  AlertCircle, CheckCircle, Bell, Plus, Zap,
  Trash2
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import AddPaymentModal from '../components/AddPaymentModal';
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
}

const PaymentsPage: React.FC = () => {
  const { academy } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'OVERDUE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAutoModalOpen, setIsAutoModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sortOrder = 'desc';

  const loadPayments = useCallback(async () => {
    if (!academy) return;
    try {
      setLoading(true);
      const data = await fetchWithAuth('/payments');
      const mapped = (data || []).map((p: {
        id: string;
        student_id: string;
        students?: { name: string };
        amount: number | string;
        due_date: string;
        payment_date: string | null;
        status: string;
        reference_id: string | null;
        invoice_url?: string;
      }) => ({
        id: p.id,
        student_id: p.student_id,
        studentName: p.students?.name || 'Unknown Student',
        amount: Number(p.amount),
        dueDate: p.due_date,
        payment_date: p.payment_date,
        status: p.status === 'COMPLETED' ? 'PAID' : p.status,
        reference_id: p.reference_id,
        invoice_url: p.invoice_url
      }));
      setPayments(mapped);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred';
      setError(message); toast(message, 'error');
    } finally { setLoading(false); }
  }, [academy, toast]);

  useEffect(() => { if (academy) loadPayments(); }, [academy, loadPayments]);

  const handleSendReminder = async (payment: Payment) => {
    try {
      await fetchWithAuth(`/payments/${payment.id}/remind`, { method: 'POST' });
      toast(`Reminder sent to ${payment.studentName}.`, 'success');
      setActiveMenuId(null);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error'); }
  };

  const updatePaymentStatus = async (id: string, newStatus: string) => {
    try {
      await fetchWithAuth(`/payments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
      loadPayments(); setActiveMenuId(null);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error'); }
  };

  const handleDeletePayment = async (id: string) => {
    if (!window.confirm("Delete this payment record?")) return;
    try {
      await fetchWithAuth(`/payments/${id}`, { method: 'DELETE' });
      loadPayments(); setActiveMenuId(null);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error'); }
  };

  const filteredPayments = (activeFilter === 'ALL' ? payments : payments.filter(p => p.status === activeFilter))
    .filter(p => p.studentName.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      const dateA = new Date(a.dueDate).getTime();
      const dateB = new Date(b.dueDate).getTime();
      return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });

  const getStatusConfig = (status: string) => {
    switch(status) {
      case 'PAID': return { color: 'text-emerald-600', bg: 'bg-emerald-50', dot: 'bg-emerald-500' };
      case 'PENDING': return { color: 'text-amber-600', bg: 'bg-amber-50', dot: 'bg-amber-500' };
      case 'OVERDUE': return { color: 'text-rose-600', bg: 'bg-rose-50', dot: 'bg-rose-500' };
      default: return { color: 'text-slate-500', bg: 'bg-slate-50', dot: 'bg-slate-400' };
    }
  };

  const stats = [
    { label: 'Money Collected', value: `₹${payments.filter(p => p.status === 'PAID').reduce((sum, p) => sum + p.amount, 0).toLocaleString()}`, icon: ArrowUpRight, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Money Pending', value: `₹${payments.filter(p => p.status === 'PENDING' || p.status === 'OVERDUE').reduce((sum, p) => sum + p.amount, 0).toLocaleString()}`, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Late Payments', value: `₹${payments.filter(p => p.status === 'OVERDUE').reduce((sum, p) => sum + p.amount, 0).toLocaleString()}`, icon: AlertCircle, color: 'text-rose-600', bg: 'bg-rose-50' },
    { label: 'Total Records', value: payments.length, icon: CreditCard, color: 'text-blue-600', bg: 'bg-blue-50' }
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {error && (
        <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center gap-3 text-rose-600 text-sm font-bold">
          <AlertCircle size={18} />
          {error}
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <IndianRupee className="text-emerald-600" size={24} />
            Finance & Billing
          </h1>
          {!loading && (
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1 ml-9">
              {payments.length} Payment Records
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3 relative">
          <button onClick={() => setIsAutoModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-50 text-amber-700 rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-amber-100 transition-all active:scale-95 border border-amber-100">
            <Zap size={14} className="fill-amber-500" /> Automate Fees
          </button>
          <button onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95">
            <Plus size={14} /> Add Record
          </button>
        </div>
      </div>

      {/* Control Bar: Search & Status Filters */}
      <div className="bg-white px-8 py-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-gray-50 p-1.5 rounded-2xl w-fit border border-gray-100">
           {(['ALL', 'PAID', 'PENDING', 'OVERDUE'] as const).map(f => (
              <button 
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-5 py-2.5 text-[10px] font-bold rounded-xl transition-all tracking-widest uppercase ${activeFilter === f ? 'bg-white text-blue-600 shadow-md border border-gray-100' : 'text-gray-400'}`}
              >
                {f}
              </button>
           ))}
        </div>

        <div className="flex-1 max-w-md relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search payments by student name..." 
            className="w-full pl-12 pr-6 py-3.5 bg-gray-50/50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all font-bold text-sm outline-none placeholder:font-medium placeholder:text-gray-300"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Stats Dashboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-8 rounded-[2.5rem] border border-slate-50 shadow-xl shadow-slate-200/20 flex flex-col gap-4">
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-inner", stat.bg, stat.color)}>
              <stat.icon size={22} />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase text-slate-400 tracking-[0.2em] mb-1">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/40 overflow-hidden relative">
        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">S.No</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Student</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Fees</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Date</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Is Paid?</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                [...Array(5)].map((_, i) => <tr key={i} className="animate-pulse"><td colSpan={6} className="px-10 py-8"><div className="h-10 bg-slate-50 rounded-2xl w-full" /></td></tr>)
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-10 py-0">
                    <div className="py-20 flex flex-col items-center justify-center bg-white rounded-[2.5rem] border border-slate-100 shadow-sm animate-in fade-in duration-500">
                      <img 
                        src="/illustrations/empty-payments.png" 
                        alt="No Payments" 
                        className="w-64 h-64 object-contain opacity-80"
                      />
                      <div className="text-center -mt-4">
                        <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">No Payments Found</p>
                        <p className="text-[11px] font-medium text-slate-400 mt-1 max-w-[240px]">
                          Automate fees or add your first payment record to start tracking revenue.
                        </p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p, idx) => {
                  const status = getStatusConfig(p.status);
                  const openUpward = idx >= filteredPayments.length - 2 && filteredPayments.length >= 3;
                  return (
                    <tr key={`${p.id}-${idx}`} className="hover:bg-blue-50/30 transition-all group">
                      <td className="px-10 py-7">
                        <span className="text-xs font-bold text-slate-400 italic">{(idx + 1).toString().padStart(2, '0')}</span>
                      </td>
                      <td className="px-10 py-7">
                        <span className="text-sm font-bold text-slate-900 tracking-tight">{p.studentName}</span>
                      </td>
                      <td className="px-10 py-7">
                        <div className="flex items-center text-sm font-bold text-slate-900">
                          <IndianRupee size={14} className="mr-0.5 text-emerald-600" />
                          {p.amount.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-10 py-7 text-xs font-bold text-slate-500">
                        {p.dueDate}
                      </td>
                      <td className="px-10 py-7">
                        <div className={cn("px-3 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-widest border w-fit flex items-center gap-2", status.bg, status.color, "border-current/10")}>
                          <div className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                          {p.status}
                        </div>
                      </td>
                      <td className="px-10 py-7 text-right relative">
                        <button onClick={() => setActiveMenuId(activeMenuId === p.id ? null : p.id)}
                          className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all">
                          <MoreVertical size={20} />
                        </button>

                        {activeMenuId === p.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenuId(null)} />
                            <div className={cn(
                              "absolute right-10 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left",
                              openUpward ? "bottom-full mb-1" : "top-16"
                            )}>
                              <button onClick={() => { setSelectedPayment(p); setIsInvoiceModalOpen(true); setActiveMenuId(null); }}
                                className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                <Download size={16} /> Get Invoice
                              </button>
                              {p.invoice_url && (
                                <a href={p.invoice_url} target="_blank" rel="noreferrer"
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-amber-600 hover:bg-amber-50 flex items-center gap-3 transition-colors">
                                  <Zap size={16} fill="currentColor" /> Swipe Secure
                                </a>
                              )}
                              {p.status !== 'PAID' && (
                                <>
                                  <button onClick={() => handleSendReminder(p)}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-indigo-600 hover:bg-indigo-50 flex items-center gap-3 transition-colors">
                                    <Bell size={16} /> Send Reminder
                                  </button>
                                  <button onClick={() => updatePaymentStatus(p.id, 'PAID')}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors">
                                    <CheckCircle size={16} /> Mark as Paid
                                  </button>
                                </>
                              )}
                              {p.status === 'PAID' && (
                                <button onClick={() => updatePaymentStatus(p.id, 'PENDING')}
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-amber-600 hover:bg-amber-50 flex items-center gap-3 transition-colors">
                                  <Clock size={16} /> Mark as Pending
                                </button>
                              )}
                              <div className="my-2 border-t border-slate-50" />
                              <button onClick={() => handleDeletePayment(p.id)}
                                className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors">
                                <Trash2 size={16} /> Delete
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

      <AddPaymentModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSuccess={() => { setIsAddModalOpen(false); loadPayments(); }} />
      <AutomatedBillingModal isOpen={isAutoModalOpen} onClose={() => setIsAutoModalOpen(false)} onSuccess={() => { setIsAutoModalOpen(false); loadPayments(); }} />
      <InvoiceModal isOpen={isInvoiceModalOpen} onClose={() => setIsInvoiceModalOpen(false)} payment={selectedPayment} academyName={academy?.academy_name} />
    </div>
  );
};

export default PaymentsPage;
