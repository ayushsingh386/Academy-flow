import React, { useState, useEffect } from 'react';
import { X, Loader2, IndianRupee, Calendar, User, AlertCircle } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface Student { id: string; name: string; status: string; }

interface Payment {
  id: string;
  student_id: string;
  studentName: string;
  amount: number;
  dueDate: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'REFUNDED';
  reference_id: string | null;
  invoice_url?: string;
  notes?: string | null;
}

interface AddPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  payment?: Payment | null;
  isPage?: boolean;
}

const AddPaymentModal: React.FC<AddPaymentModalProps> = ({ isOpen, onClose, onSuccess, payment, isPage }) => {
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const defaultDueDate = nextWeek.toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    student_id: '', amount: '', status: 'pending', due_date: defaultDueDate, reference_id: '', notes: ''
  });

  useEffect(() => {
    if (isOpen || isPage) {
      if (payment) {
        setFormData({
          student_id: payment.student_id,
          amount: String(payment.amount),
          status: payment.status === 'PAID' ? 'paid' : payment.status.toLowerCase(),
          due_date: payment.dueDate,
          reference_id: payment.reference_id || '',
          notes: payment.notes || ''
        });
      } else {
        setFormData({ student_id: '', amount: '', status: 'pending', due_date: defaultDueDate, reference_id: '', notes: '' });
      }
      setErrors({});
      fetchStudents();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isPage, payment]);

  const fetchStudents = async () => {
    setLoadingStudents(true);
    try {
      const data = await fetchWithAuth('/students');
      if (data && Array.isArray(data)) setStudents(data as Student[]);
    } catch (err) {
      console.error('Failed to load students', err);
    } finally {
      setLoadingStudents(false);
    }
  };

  if (!isOpen && !isPage) return null;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.student_id) newErrors.student_id = 'Please select a student';
    const amount = Number(formData.amount);
    if (!formData.amount) newErrors.amount = 'Amount is required';
    else if (isNaN(amount) || amount <= 0) newErrors.amount = 'Amount must be a positive number';
    else if (amount > 1_000_000) newErrors.amount = 'Amount seems too large';
    if (!formData.due_date) newErrors.due_date = 'Due date is required';
    if (formData.reference_id && formData.reference_id.length > 100) newErrors.reference_id = 'Reference ID must be under 100 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      if (payment) {
        // Edit record
        await fetchWithAuth(`/payments/${payment.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            student_id: formData.student_id,
            amount: Number(formData.amount),
            status: formData.status,
            due_date: formData.due_date,
            notes: formData.notes.trim() || null,
            reference_id: formData.reference_id.trim() || null
          })
        });
      } else {
        // Create record
        await fetchWithAuth('/payments', {
          method: 'POST',
          body: JSON.stringify({
            student_id: formData.student_id,
            amount: Number(formData.amount),
            status: formData.status,
            due_date: formData.due_date,
            notes: formData.notes.trim() || undefined,
            reference_id: formData.reference_id.trim() || undefined
          })
        });
      }
      onSuccess();
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : 'Failed to save payment record' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
  };

  const containerClass = isPage
    ? "relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm flex flex-col border border-slate-200 overflow-hidden mx-auto my-4 animate-in fade-in duration-300"
    : "w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300 overflow-hidden border border-slate-100";

  const formMarkup = (
    <div className={containerClass}>
      {/* Header */}
      <div className="flex justify-between items-center px-10 py-8 bg-slate-900 text-white shrink-0">
        <div>
          <h2 className="text-xl font-bold italic uppercase tracking-tight">{payment ? 'Edit Fees' : 'Add Fees'}</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">{payment ? 'Update Record' : 'Payment Record'}</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
        <div className="p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white" {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
          {errors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold flex items-center animate-in slide-in-from-top-2">
              <AlertCircle size={18} className="mr-3 shrink-0" /> {errors.submit}
            </div>
          )}

          {/* Student */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><User size={12} /> Student Name <span className="text-rose-500">*</span></label>
            {loadingStudents ? (
              <div className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-400 flex items-center">
                <Loader2 size={16} className="animate-spin mr-2" /> Loading roster...
              </div>
            ) : (
              <select
                disabled={payment?.status === 'PAID'}
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.student_id ? 'border-rose-300' : 'border-gray-200'} rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all appearance-none disabled:opacity-75 disabled:cursor-not-allowed`}
                value={formData.student_id} onChange={e => handleChange('student_id', e.target.value)}>
                <option value="" disabled>Select a student...</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            {errors.student_id && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1 mt-1">{errors.student_id}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Amount */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><IndianRupee size={12} /> Amount Due <span className="text-rose-500">*</span></label>
              <input type="number" min="1" max="1000000" placeholder="0.00"
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.amount ? 'border-rose-300' : 'border-gray-200'} rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all`}
                value={formData.amount} onChange={e => handleChange('amount', e.target.value)} />
              {errors.amount && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1 mt-1">{errors.amount}</p>}
            </div>
            {/* Status */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Is it Paid?</label>
              <select className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all appearance-none"
                value={formData.status} onChange={e => handleChange('status', e.target.value)}>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="paid" disabled={!!payment}>Paid</option>
              </select>
            </div>
          </div>

          {/* Due Date */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><Calendar size={12} /> Due Date <span className="text-rose-500">*</span></label>
            <input type="date"
              className={`w-full px-4 py-3 bg-gray-50 border ${errors.due_date ? 'border-rose-300' : 'border-gray-200'} rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all`}
              value={formData.due_date} onChange={e => handleChange('due_date', e.target.value)} />
            {errors.due_date && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1 mt-1">{errors.due_date}</p>}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Notes</label>
            <textarea placeholder="e.g. monthly batch tuition or tournament fee..."
              rows={2}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all resize-none"
              value={formData.notes} onChange={e => handleChange('notes', e.target.value)} />
          </div>

          {/* Reference ID */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Reference ID / Payment ID (Optional)</label>
            <input type="text" maxLength={100} placeholder="e.g. UPI-123456 or bank confirmation"
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all"
              value={formData.reference_id} onChange={e => handleChange('reference_id', e.target.value)} />
          </div>
        </div>

        <div className="pt-5 px-10 pb-10 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-100 shrink-0 bg-white">
          <button type="button" onClick={onClose} className="px-6 py-3.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all outline-none">Cancel</button>
          <button type="submit" disabled={loading || loadingStudents} className="px-8 py-3.5 bg-blue-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-2xl hover:bg-blue-500 active:scale-95 transition-all shadow-xl shadow-blue-900/10 disabled:opacity-50 min-w-[120px] flex items-center justify-center">
            {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Record'}
          </button>
        </div>
      </form>
    </div>
  );

  if (isPage) {
    return formMarkup;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      {formMarkup}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.1); }
      `}</style>
    </div>
  );
};

export default AddPaymentModal;
