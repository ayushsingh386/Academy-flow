import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  isPage?: boolean;
}

const sanitizeText = (val: string) => val.replace(/<[^>]*>/g, '').trim();

const VALID_LEVELS = ['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'];

const AddStudentModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, isPage }) => {
  const [formData, setFormData] = useState({
    name: '', age: '', parent_name: '', phone: '', email: '',
    level: 'Beginner', rating: '800', lichess_username: '', batch_id: '', coach_id: '', branch_id: '',
    fide_id: '', scholarship_amount: '0', discount_type: 'NONE'
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  const [render, setRender] = useState(isOpen);

  React.useEffect(() => {
    if (isOpen) {
      setRender(true);
      fetchWithAuth('/batches')
        .then((data: unknown) => setBatches(Array.isArray(data) ? (data as { id: string; name: string }[]) : []))
        .catch(console.error);
      fetchWithAuth('/coaches')
        .then((data: unknown) => setCoaches(Array.isArray(data) ? (data as { id: string; name: string }[]) : []))
        .catch(console.error);
      fetchWithAuth('/branches')
        .then((data: unknown) => setBranches(Array.isArray(data) ? (data as { id: string; name: string }[]) : []))
        .catch(console.error);
      setErrors({});
    } else {
      const t = setTimeout(() => setRender(false), 700);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  if (!render) return null;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const name = sanitizeText(formData.name);
    const phone = formData.phone.trim();
    const email = formData.email.trim();
    const ageVal = formData.age ? parseInt(formData.age) : null;
    const ratingVal = formData.rating ? parseInt(formData.rating) : null;

    if (!name) newErrors.name = 'Student name is required';
    else if (name.length > 80) newErrors.name = 'Name must be under 80 characters';

    if (!phone) newErrors.phone = 'Phone number is required';
    else if (!/^\+?[\d\s\-()]{10,15}$/.test(phone)) newErrors.phone = 'Enter a valid 10–15 digit phone number';

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) newErrors.email = 'Enter a valid email address';
    if (email && email.length > 120) newErrors.email = 'Email must be under 120 characters';

    if (ageVal !== null && (ageVal < 3 || ageVal > 120)) newErrors.age = 'Age must be between 3 and 120';

    if (!VALID_LEVELS.includes(formData.level)) newErrors.level = 'Invalid level selection';

    if (ratingVal !== null && (ratingVal < 100 || ratingVal > 3500)) newErrors.rating = 'Rating must be between 100 and 3500';

    if (formData.lichess_username && !/^[a-zA-Z0-9_-]{2,20}$/.test(formData.lichess_username)) {
      newErrors.lichess_username = 'Invalid Lichess username (2–20 alphanumeric chars)';
    }

    if (formData.fide_id && !/^\d{1,8}$/.test(formData.fide_id)) {
      newErrors.fide_id = 'FIDE ID must be 1–8 digits only';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      await fetchWithAuth('/students', {
        method: 'POST',
        body: JSON.stringify({
          name: sanitizeText(formData.name),
          parent_name: sanitizeText(formData.parent_name),
          phone: formData.phone.trim(),
          email: formData.email.trim().toLowerCase() || undefined,
          age: formData.age ? parseInt(formData.age) : null,
          level: formData.level,
          rating: formData.rating ? parseInt(formData.rating) : 800,
          lichess_username: formData.lichess_username.trim() || undefined,
          fide_id: formData.fide_id.trim() || undefined,
          batch_id: formData.batch_id || null,
          coach_id: formData.coach_id || null,
          branch_id: formData.branch_id || null,
          scholarship_amount: formData.scholarship_amount ? parseFloat(formData.scholarship_amount) : 0,
          discount_type: formData.discount_type
        })
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : 'Failed to add student' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => { const n = { ...prev }; delete n[field]; return n; });
  };

  const containerClass = isPage
    ? "relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm flex flex-col border border-slate-200 overflow-hidden mx-auto my-4"
    : "relative w-full max-w-lg bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl flex flex-col h-[90vh] sm:h-auto sm:max-h-[90vh] animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 overflow-hidden border border-slate-100 mt-auto sm:mt-0";

  const formContentClass = isPage
    ? "p-6 sm:p-8 space-y-5 bg-white"
    : "p-6 sm:p-8 space-y-5 overflow-y-auto flex-1 custom-scrollbar bg-white";

  const formMarkup = (
    <div className={containerClass}>
      {/* Header */}
      <div className="flex justify-between items-center px-8 sm:px-10 py-6 sm:py-8 bg-slate-900 text-white shrink-0">
        <div>
          <h2 className="text-xl font-bold italic uppercase tracking-tight">Add Student</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">New Enrollment</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className={formContentClass} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
          {errors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold flex items-center">
              <AlertCircle size={18} className="mr-3 shrink-0" /> {errors.submit}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Student Name <span className="text-rose-400">*</span></label>
              <input type="text" maxLength={80}
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.name ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="Aryan Sharma" value={formData.name} onChange={e => handleChange('name', e.target.value)} />
              {errors.name && <p className="text-[10px] text-rose-400 font-semibold uppercase tracking-widest ml-1">{errors.name}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest ml-1">Age</label>
              <input type="number" min={3} max={120}
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.age ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="10" value={formData.age} onChange={e => handleChange('age', e.target.value)} />
              {errors.age && <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest ml-1">{errors.age}</p>}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Parent Name</label>
            <input type="text" maxLength={80}
              className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all"
              placeholder="Parent's Name" value={formData.parent_name} onChange={e => handleChange('parent_name', e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Phone / WhatsApp <span className="text-rose-400">*</span></label>
              <input type="tel" maxLength={15}
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.phone ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="Phone number" value={formData.phone} onChange={e => handleChange('phone', e.target.value)} />
              {errors.phone && <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest ml-1">{errors.phone}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Lichess Username</label>
              <input type="text" maxLength={20}
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.lichess_username ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="MagnusCarlsen" value={formData.lichess_username} onChange={e => handleChange('lichess_username', e.target.value)} />
              {errors.lichess_username && <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest ml-1">{errors.lichess_username}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">FIDE ID</label>
              <input type="text" maxLength={8} inputMode="numeric"
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.fide_id ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all`}
                placeholder="e.g. 1503014" value={formData.fide_id} onChange={e => handleChange('fide_id', e.target.value.replace(/\D/g, ''))} />
              {errors.fide_id && <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest ml-1">{errors.fide_id}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">FIDE Rating</label>
              <input type="number" min={100} max={3500}
                className={`w-full px-4 py-3.5 bg-slate-50 border ${errors.rating ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 transition-all`}
                placeholder="800" value={formData.rating} onChange={e => handleChange('rating', e.target.value)} />
              {errors.rating && <p className="text-[10px] text-rose-400 font-bold uppercase tracking-widest ml-1">{errors.rating}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Select Batch</label>
              <select className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 transition-all appearance-none"
                value={formData.batch_id} onChange={e => handleChange('batch_id', e.target.value)}>
                <option value="">No Batch</option>
                {batches.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Select Coach</label>
              <select className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 transition-all appearance-none"
                value={formData.coach_id} onChange={e => handleChange('coach_id', e.target.value)}>
                <option value="">No Coach</option>
                {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Select Branch</label>
            <select className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 transition-all appearance-none"
              value={formData.branch_id} onChange={e => handleChange('branch_id', e.target.value)}>
              <option value="">No Branch</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Fees Discount</label>
                <input type="number" min={0}
                  className="w-full px-4 py-3 bg-white border border-blue-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 placeholder:text-slate-400 transition-all"
                  placeholder="0.00" value={formData.scholarship_amount} onChange={e => handleChange('scholarship_amount', e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Type</label>
                <select className="w-full px-4 py-3 bg-white border border-blue-100 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-slate-900 transition-all appearance-none"
                  value={formData.discount_type} onChange={e => handleChange('discount_type', e.target.value)}>
                  <option value="NONE">None</option>
                  <option value="PERCENTAGE">%</option>
                  <option value="FIXED">₹</option>
                  <option value="SCHOLARSHIP">Full</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-100 shrink-0 bg-white">
          <button type="button" onClick={onClose} className="w-full sm:w-auto px-6 py-4 sm:py-3.5 text-[11px] font-semibold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all focus:ring-4 focus:ring-slate-50 outline-none">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto px-8 py-4 sm:py-3.5 bg-blue-600 text-white text-[11px] font-semibold uppercase tracking-widest rounded-2xl hover:bg-blue-500 active:scale-95 transition-all shadow-xl shadow-blue-900/10 disabled:opacity-50 focus:ring-4 focus:ring-blue-600/10 outline-none flex items-center justify-center min-w-[120px]">
            {isSubmitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save Student'}
          </button>
        </div>
      </form>
    </div>
  );

  if (isPage) {
    return formMarkup;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-300">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal Container */}
      {formMarkup}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.1); }
      `}</style>
    </div>
  );
};

export default AddStudentModal;
