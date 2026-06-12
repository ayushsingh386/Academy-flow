import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface CoachData {
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  username?: string;
  password?: string;
  specialization?: string;
  time_slot?: string;
  experience_years?: number | string;
  branch_id?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  coach?: CoachData;
  isPage?: boolean;
}

const sanitizeText = (val: string) => val.replace(/<[^>]*>/g, '').trim();

const VALID_SPECIALIZATIONS = ['', 'Beginner Specialist', 'Intermediate', 'FIDE Rated', 'Grandmaster'];

const AddCoachModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, coach, isPage }) => {
  const [formData, setFormData] = useState({
    name: coach?.name || '',
    email: coach?.email || '',
    phone: coach?.phone || '',
    username: coach?.username || '',
    password: '',
    specialization: coach?.specialization || '',
    time_slot: coach?.time_slot || '',
    experience_years: String(coach?.experience_years || ''),
    available_start_time: '06:00',
    available_end_time: '21:00',
    branch_id: coach?.branch_id || ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);

  React.useEffect(() => {
    if (isOpen) {
      fetchWithAuth('/branches').then(data => setBranches(Array.isArray(data) ? data : [])).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const name = sanitizeText(formData.name);
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    const expYears = formData.experience_years ? parseInt(formData.experience_years) : null;

    if (!name) newErrors.name = 'Name is required';
    else if (name.length > 80) newErrors.name = 'Name must be under 80 characters';

    if (!email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) newErrors.email = 'Enter a valid email address';
    else if (email.length > 120) newErrors.email = 'Email must be under 120 characters';

    if (!formData.username) newErrors.username = 'Username is required';
    else if (formData.username.length < 3) newErrors.username = 'Username must be at least 3 characters';
    else if (!/^[a-zA-Z0-9._-]+$/.test(formData.username)) newErrors.username = 'Username can only contain letters, numbers, dots, underscores, and hyphens';

    if (phone && !/^\+?[\d\s\-()]{10,15}$/.test(phone)) newErrors.phone = 'Enter a valid 10–15 digit phone number';

    if (formData.specialization && !VALID_SPECIALIZATIONS.includes(formData.specialization)) {
      newErrors.specialization = 'Invalid specialization';
    }

    if (expYears !== null && (isNaN(expYears) || expYears < 0 || expYears > 60)) {
      newErrors.experience_years = 'Experience must be between 0 and 60 years';
    }

    if (!coach && !formData.password) {
      newErrors.password = 'Password is required for new accounts';
    } else if (formData.password && formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const method = coach ? 'PUT' : 'POST';
      const endpoint = coach ? `/coaches/${coach.id}` : '/coaches';

      await fetchWithAuth(endpoint, {
        method,
        body: JSON.stringify({
          name: sanitizeText(formData.name),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim() || undefined,
          username: formData.username.trim().toLowerCase(),
          password: formData.password || undefined,
          specialization: formData.specialization || undefined,
          time_slot: formData.time_slot || undefined,
          experience_years: formData.experience_years ? parseInt(formData.experience_years) : 0,
          available_start_time: formData.available_start_time || undefined,
          available_end_time: formData.available_end_time || undefined,
          branch_id: formData.branch_id || null
        })
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrors({ submit: err instanceof Error ? err.message : 'Failed to save coach' });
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
    : "w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300 overflow-hidden border border-slate-100";

  const formContentClass = isPage
    ? "p-8 space-y-6 bg-white"
    : "p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white";

  const formMarkup = (
    <div className={containerClass}>
      {/* Header */}
      <div className="flex justify-between items-center px-10 py-8 bg-slate-900 text-white shrink-0">
        <div>
          <h2 className="text-xl font-bold italic uppercase tracking-tight">{coach ? 'Edit Coach' : 'Add Coach'}</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">Staff Management</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className={formContentClass} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
          {errors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold flex items-center animate-in slide-in-from-top-2">
              <AlertCircle size={18} className="mr-3 shrink-0" /> {errors.submit}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest ml-1">Full Name <span className="text-rose-500">*</span></label>
            <input type="text" maxLength={80}
              className={`w-full px-5 py-3.5 bg-slate-50 border ${errors.name ? 'border-rose-500/60' : 'border-slate-100'} rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-slate-900 placeholder:text-slate-400 transition-all`}
              placeholder="Grandmaster Magnus" value={formData.name} onChange={e => handleChange('name', e.target.value)} />
            {errors.name && <p className="text-[10px] text-rose-500 font-semibold uppercase tracking-widest ml-1 mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest ml-1">Username <span className="text-rose-500">*</span></label>
              <input required type="text"
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.username ? 'border-rose-300' : 'border-gray-200'} rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-gray-900 placeholder:text-gray-400 transition-all`}
                placeholder="magnus123" value={formData.username} onChange={e => handleChange('username', e.target.value.toLowerCase())} />
              {errors.username && <p className="text-[10px] text-rose-500 font-semibold uppercase tracking-widest ml-1 mt-1">{errors.username}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest ml-1">Password {coach ? '(Optional)' : '*'}</label>
              <input required={!coach} type="password"
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.password ? 'border-rose-300' : 'border-gray-200'} rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-gray-900 placeholder:text-gray-400 transition-all`}
                placeholder="••••••••" value={formData.password} onChange={e => handleChange('password', e.target.value)} />
              {errors.password && <p className="text-[10px] text-rose-500 font-semibold uppercase tracking-widest ml-1 mt-1">{errors.password}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest ml-1">Email Address <span className="text-rose-500">*</span></label>
              <input type="email" maxLength={120}
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.email ? 'border-rose-300' : 'border-gray-200'} rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-semibold text-gray-900 placeholder:text-gray-400 transition-all`}
                placeholder="magnus@chess.com" value={formData.email} onChange={e => handleChange('email', e.target.value)} />
              {errors.email && <p className="text-[10px] text-rose-500 font-semibold uppercase tracking-widest ml-1 mt-1">{errors.email}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Phone Number</label>
              <input type="tel" maxLength={15}
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.phone ? 'border-rose-300' : 'border-gray-200'} rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 placeholder:text-gray-400 transition-all`}
                placeholder="+91 98765 43210" value={formData.phone} onChange={e => handleChange('phone', e.target.value)} />
              {errors.phone && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1 mt-1">{errors.phone}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Expertise</label>
              <select className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 transition-all appearance-none"
                value={formData.specialization} onChange={e => handleChange('specialization', e.target.value)}>
                <option value="">Select Level</option>
                <option value="Beginner Specialist">Beginner Specialist</option>
                <option value="Intermediate">Intermediate</option>
                <option value="FIDE Rated">FIDE Rated</option>
                <option value="Grandmaster">Grandmaster</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Experience (Years)</label>
              <input type="number" min={0} max={60}
                className={`w-full px-4 py-3 bg-gray-50 border ${errors.experience_years ? 'border-rose-300' : 'border-gray-200'} rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 placeholder:text-gray-400 transition-all`}
                placeholder="5" value={formData.experience_years} onChange={e => handleChange('experience_years', e.target.value)} />
              {errors.experience_years && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1 mt-1">{errors.experience_years}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Working Hours / Batches</label>
              <input type="text"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-50 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 placeholder:text-gray-400 transition-all"
                placeholder="e.g. 4 PM - 8 PM IST" value={formData.time_slot} onChange={e => handleChange('time_slot', e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Assign Branch</label>
              <select className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-50 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 transition-all appearance-none"
                value={formData.branch_id} onChange={e => handleChange('branch_id', e.target.value)}>
                <option value="">No Branch Assigned</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-6 mt-2">
            <div className="col-span-2">
              <h3 className="text-xs font-bold text-gray-900">Work Shift</h3>
              <p className="text-[10px] text-gray-400 font-medium">Standard working hours for the coach.</p>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Start Time</label>
              <input type="time"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 transition-all"
                value={formData.available_start_time} onChange={e => handleChange('available_start_time', e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">End Time</label>
              <input type="time"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none text-sm font-bold text-gray-900 transition-all"
                value={formData.available_end_time} onChange={e => handleChange('available_end_time', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="pt-5 px-10 pb-10 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-100 shrink-0 bg-white">
          <button type="button" onClick={onClose} className="px-6 py-3.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all outline-none">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="px-8 py-3.5 bg-blue-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-2xl hover:bg-blue-500 active:scale-95 transition-all shadow-xl shadow-blue-900/10 disabled:opacity-50 min-w-[120px] flex items-center justify-center">
            {isSubmitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : (coach ? 'Save Changes' : 'Add Coach')}
          </button>
        </div>
      </form>
    </div>
  );

  if (isPage) {
    return formMarkup;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300" data-lenis-prevent>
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

export default AddCoachModal;
