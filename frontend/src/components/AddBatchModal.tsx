import React, { useState, useEffect } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface Coach { id: string; name: string; }

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const sanitizeText = (val: string) => val.replace(/<[^>]*>/g, '').trim();

const AddBatchModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({ name: '', coach_id: '', branch_id: '', schedule_description: '', max_students: 15 });
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchWithAuth('/coaches')
        .then((data: unknown) => setCoaches(Array.isArray(data) ? (data as Coach[]) : []))
        .catch(console.error);
      fetchWithAuth('/branches')
        .then((data: unknown) => setBranches(Array.isArray(data) ? (data as { id: string; name: string }[]) : []))
        .catch(console.error);
      setFormData({ name: '', coach_id: '', branch_id: '', schedule_description: '', max_students: 15 });
      setErrors({});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!sanitizeText(formData.name)) newErrors.name = 'Class name is required';
    else if (formData.name.length > 100) newErrors.name = 'Must be under 100 characters';
    if (!formData.coach_id) newErrors.coach_id = 'Please select a coach';
    if (formData.max_students < 1 || formData.max_students > 200) newErrors.max_students = 'Capacity must be 1–200';
    if (formData.schedule_description.length > 300) newErrors.schedule_description = 'Max 300 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      setIsSubmitting(true);
      await fetchWithAuth('/batches', {
        method: 'POST',
        body: JSON.stringify({
          name: sanitizeText(formData.name),
          coach_id: formData.coach_id || null,
          branch_id: formData.branch_id || null,
          schedule_description: sanitizeText(formData.schedule_description),
          max_students: formData.max_students
        })
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : 'Failed to create class' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-300">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl flex flex-col h-[80vh] sm:h-auto sm:max-h-[90vh] animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 overflow-hidden border border-slate-100 mt-auto sm:mt-0">
        <div className="flex justify-between items-center px-8 sm:px-10 py-6 sm:py-8 bg-slate-900 text-white shrink-0">
          <div>
            <h2 className="text-xl font-bold italic uppercase tracking-tight">Create Batch</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">Class Management</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <div className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white relative" data-lenis-prevent>
            {errors.submit && (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold uppercase tracking-widest flex items-center">
                <AlertCircle size={18} className="mr-3 shrink-0" /> {errors.submit}
              </div>
            )}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Batch Name <span className="text-rose-400">*</span></label>
              <input type="text" maxLength={100}
                className={`w-full px-5 py-4 sm:py-3.5 bg-slate-50 border ${errors.name ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="Mon-Wed-Fri (5 PM)" value={formData.name}
                onChange={e => handleChange('name', e.target.value)} />
              {errors.name && <p className="text-[10px] text-rose-400 font-semibold uppercase tracking-widest ml-1">{errors.name}</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Select Coach <span className="text-rose-400">*</span></label>
                <select className={`w-full px-5 py-4 sm:py-3.5 bg-slate-50 border ${errors.coach_id ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold appearance-none text-slate-900 transition-all`}
                  value={formData.coach_id} onChange={e => handleChange('coach_id', e.target.value)}>
                  <option value="">Select Coach</option>
                  {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {errors.coach_id && <p className="text-[10px] text-rose-400 font-semibold uppercase tracking-widest ml-1">{errors.coach_id}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Select Branch</label>
                <select className={`w-full px-5 py-4 sm:py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold appearance-none text-slate-900 transition-all`}
                  value={formData.branch_id} onChange={e => handleChange('branch_id', e.target.value)}>
                  <option value="">No Branch Assigned</option>
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Max Students</label>
                <input type="number" min={1} max={200}
                  className={`w-full px-5 py-4 sm:py-3.5 bg-slate-50 border ${errors.max_students ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 transition-all`}
                  value={formData.max_students} onChange={e => handleChange('max_students', parseInt(e.target.value) || 1)} />
                {errors.max_students && <p className="text-[10px] text-rose-400 font-semibold uppercase tracking-widest ml-1">{errors.max_students}</p>}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Time & Days</label>
              <textarea rows={2} maxLength={300}
                className="w-full px-5 py-4 sm:py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold resize-none text-slate-900 placeholder:text-slate-400 transition-all"
                placeholder="E.g. Monday, Wednesday, Friday at 5:00 PM"
                value={formData.schedule_description} onChange={e => handleChange('schedule_description', e.target.value)} />
            </div>
          </div>

          <div className="p-6 sm:p-8 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-100 shrink-0 bg-white">
            <button type="button" onClick={onClose} className="w-full sm:w-auto px-6 py-4 text-[11px] font-semibold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all focus:ring-4 focus:ring-slate-50 outline-none">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto px-10 py-4 bg-blue-600 text-white text-[11px] font-semibold uppercase tracking-widest rounded-2xl hover:bg-blue-500 active:scale-95 transition-all shadow-xl shadow-blue-900/10 disabled:opacity-50 focus:ring-4 focus:ring-blue-600/10 outline-none flex items-center justify-center min-w-[140px]">
              {isSubmitting ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Batch'}
            </button>
          </div>
        </form>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.1); }
      `}</style>
    </div>
  );
};

export default AddBatchModal;
