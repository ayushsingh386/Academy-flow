import React, { useState, useEffect } from 'react';
import { useLeads } from '../hooks/useLeads';
import { X, Phone, Mail, MapPin, AlertCircle } from 'lucide-react';
import { STAGES, type LeadStage, type Lead } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  isPage?: boolean;
  editingLead?: Lead | null;
}

// Sanitize: strip HTML tags to prevent XSS stored in names
const sanitizeText = (val: string) => val.replace(/<[^>]*>/g, '').trim();

const AddLeadModal: React.FC<Props> = ({ isOpen, onClose, isPage, editingLead }) => {
  const { addLead, updateLead } = useLeads();
  const [formData, setFormData] = useState({
    studentName: '',
    parentName: '',
    phone: '',
    email: '',
    stage: 'New' as LeadStage,
    source: 'Website',
    studentAge: '',
    studentLevel: 'Beginner',
    country: 'India',
    timezone: 'Asia/Kolkata',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingLead) {
        setFormData({
          studentName: editingLead.studentName || '',
          parentName: editingLead.parentName || '',
          phone: editingLead.phone || '',
          email: editingLead.email || '',
          stage: editingLead.stage || 'New',
          source: editingLead.source || 'Website',
          studentAge: editingLead.student_age ? String(editingLead.student_age) : '',
          studentLevel: editingLead.student_level || 'Beginner',
          country: editingLead.country || 'India',
          timezone: editingLead.timezone || 'Asia/Kolkata',
        });
      } else {
        setFormData({
          studentName: '',
          parentName: '',
          phone: '',
          email: '',
          stage: 'New',
          source: 'Website',
          studentAge: '',
          studentLevel: 'Beginner',
          country: 'India',
          timezone: 'Asia/Kolkata',
        });
      }
      setErrors({});
    }
  }, [isOpen, editingLead]);

  if (!isOpen) return null;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    const studentName = sanitizeText(formData.studentName);
    const parentName = sanitizeText(formData.parentName);
    const phone = formData.phone.trim();
    const email = formData.email.trim();

    if (!studentName) newErrors.studentName = 'Student name is required';
    else if (studentName.length > 80) newErrors.studentName = 'Name must be under 80 characters';

    if (!parentName) newErrors.parentName = 'Parent name is required';
    else if (parentName.length > 80) newErrors.parentName = 'Name must be under 80 characters';

    if (!phone) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^\+?[\d\s\-()]{10,15}$/.test(phone)) {
      newErrors.phone = 'Enter a valid 10–15 digit phone number';
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (email && email.length > 120) {
      newErrors.email = 'Email must be under 120 characters';
    }

    if (formData.studentAge && (isNaN(Number(formData.studentAge)) || Number(formData.studentAge) < 3 || Number(formData.studentAge) > 100)) {
      newErrors.studentAge = 'Age must be between 3 and 100';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const leadPayload = {
        studentName: sanitizeText(formData.studentName),
        parentName: sanitizeText(formData.parentName),
        phone: formData.phone.trim(),
        email: formData.email.trim().toLowerCase(),
        student_age: formData.studentAge ? Number(formData.studentAge) : undefined,
        student_level: formData.studentLevel as any,
        country: formData.country,
        timezone: formData.timezone,
        source: formData.source,
      };

      if (editingLead) {
        await updateLead(editingLead.id, {
          ...leadPayload,
          stage: formData.stage,
        });
      } else {
        await addLead({
          ...leadPayload,
          stage: formData.stage,
        });
      }
      
      onClose();
      setFormData({ 
        studentName: '', 
        parentName: '', 
        phone: '', 
        email: '', 
        stage: 'New' as LeadStage, 
        source: 'Website',
        studentAge: '',
        studentLevel: 'Beginner',
        country: 'India',
        timezone: 'Asia/Kolkata',
      });
      setErrors({});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add lead. Please try again.';
      setErrors({ submit: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCountryChange = (country: string) => {
    let tz = 'UTC';
    if (country === 'India') tz = 'Asia/Kolkata';
    else if (country === 'United Kingdom') tz = 'Europe/London';
    else if (country === 'United States') tz = 'America/New_York';
    else if (country === 'United Arab Emirates') tz = 'Asia/Dubai';
    else if (country === 'Canada') tz = 'America/Toronto';
    else if (country === 'Australia') tz = 'Australia/Sydney';
    else if (country === 'Singapore') tz = 'Asia/Singapore';
    else if (country === 'Germany') tz = 'Europe/Berlin';
    else if (country === 'Netherlands') tz = 'Europe/Amsterdam';

    setFormData(prev => ({
      ...prev,
      country,
      timezone: tz
    }));
  };

  const containerClass = isPage
    ? "relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm flex flex-col border border-slate-200 overflow-hidden mx-auto my-4"
    : "relative w-full max-w-lg bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl flex flex-col h-[90vh] sm:h-auto sm:max-h-[90vh] animate-in slide-in-from-bottom sm:zoom-in-95 duration-300 overflow-hidden border border-slate-100 mt-auto sm:mt-0";

  const formContentClass = isPage
    ? "p-6 sm:p-8 space-y-6 bg-white"
    : "p-6 sm:p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white";

  const formMarkup = (
    <div className={containerClass}>
      {/* Header */}
      <div className="flex justify-between items-center px-8 sm:px-10 py-6 sm:py-8 bg-slate-900 text-white shrink-0">
        <div>
          <h2 className="text-xl font-bold italic uppercase tracking-tight">{editingLead ? 'Edit Lead' : 'Add Lead'}</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">{editingLead ? 'Update Profile' : 'New Inquiry'}</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
        <div className={formContentClass} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
          {errors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold flex items-center animate-in fade-in slide-in-from-top-2">
              <AlertCircle size={18} className="mr-3 shrink-0" /> {errors.submit}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">
                Student Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={80}
                className={`w-full px-5 py-3.5 bg-gray-50 border ${errors.studentName ? 'border-rose-500/60 ring-2 ring-rose-500/20' : 'border-gray-200'} rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900`}
                placeholder="E.g. Magnus"
                value={formData.studentName}
                onChange={e => handleChange('studentName', e.target.value)}
              />
              {errors.studentName && (
                <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1">{errors.studentName}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">
                Parent Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={80}
                className={`w-full px-5 py-3.5 bg-gray-50 border ${errors.parentName ? 'border-rose-500/60 ring-2 ring-rose-500/20' : 'border-gray-200'} rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900`}
                placeholder="E.g. Carlsen Senior"
                value={formData.parentName}
                onChange={e => handleChange('parentName', e.target.value)}
              />
              {errors.parentName && (
                 <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1">{errors.parentName}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1 flex items-center">
                <Phone size={12} className="mr-2 text-gray-400" /> WhatsApp/Phone <span className="text-rose-500 ml-1">*</span>
              </label>
              <input
                type="tel"
                maxLength={15}
                className={`w-full px-5 py-3.5 bg-gray-50 border ${errors.phone ? 'border-rose-500/60 ring-2 ring-rose-500/20' : 'border-gray-200'} rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900`}
                placeholder="10-digit number"
                value={formData.phone}
                onChange={e => handleChange('phone', e.target.value)}
              />
              {errors.phone && (
                <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1">{errors.phone}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1 flex items-center">
                <Mail size={12} className="mr-2 text-gray-400" /> Email Address
              </label>
              <input
                type="email"
                maxLength={120}
                className={`w-full px-5 py-3.5 bg-gray-50 border ${errors.email ? 'border-rose-500/60 ring-2 ring-rose-500/20' : 'border-gray-200'} rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900`}
                placeholder="user@example.com"
                value={formData.email}
                onChange={e => handleChange('email', e.target.value)}
              />
              {errors.email && <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1">{errors.email}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Current Status</label>
              <select
                className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold shadow-sm outline-none appearance-none text-gray-900"
                value={formData.stage}
                onChange={e => handleChange('stage', e.target.value)}
              >
                {STAGES.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1 flex items-center">
                <MapPin size={12} className="mr-2 text-gray-400" /> How did they find us?
              </label>
              <select
                className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold shadow-sm outline-none appearance-none text-gray-900"
                value={formData.source}
                onChange={e => handleChange('source', e.target.value)}
              >
                <option value="Website">🌐 Website Organic</option>
                <option value="WhatsApp Inquiry">💬 WhatsApp Inquiry</option>
                <option value="Facebook">📘 Facebook</option>
                <option value="Instagram">📸 Instagram</option>
                <option value="Personal Call">📞 Personal Call / Message</option>
                <option value="Website Email">📧 Website Email Lead</option>
                <option value="Inquiry Form">📋 Inquiry Form</option>
                <option value="Referral">🤝 Direct Referral</option>
                <option value="Marketing Team">📊 Marketing Team (Excel)</option>
                <option value="Google Ads">🔍 Google Ads</option>
                <option value="Walk-in">🚶 Walk-in Inquiry</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Student Age</label>
              <input
                type="number"
                min="3"
                max="100"
                className={`w-full px-5 py-3.5 bg-gray-50 border ${errors.studentAge ? 'border-rose-500/60 ring-2 ring-rose-500/20' : 'border-gray-200'} rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900`}
                placeholder="Age"
                value={formData.studentAge}
                onChange={e => handleChange('studentAge', e.target.value)}
              />
              {errors.studentAge && (
                <p className="text-[10px] text-rose-500 font-bold uppercase tracking-widest ml-1">{errors.studentAge}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Student Level</label>
              <select
                className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold shadow-sm outline-none appearance-none text-gray-900"
                value={formData.studentLevel}
                onChange={e => handleChange('studentLevel', e.target.value)}
              >
                <option value="Beginner">Beginner</option>
                <option value="Adv Beginner">Adv Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Semi-Advance">Semi-Advance</option>
                <option value="Advance-A">Advance-A</option>
                <option value="Advance-B">Advance-B</option>
                <option value="Expert">Expert</option>
                <option value="Master">Master</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Country</label>
              <select
                className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-bold shadow-sm outline-none appearance-none text-gray-900"
                value={formData.country}
                onChange={e => handleCountryChange(e.target.value)}
              >
                <option value="India">India</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
                <option value="United Arab Emirates">United Arab Emirates</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
                <option value="Singapore">Singapore</option>
                <option value="Germany">Germany</option>
                <option value="Netherlands">Netherlands</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Timezone</label>
              <input
                type="text"
                maxLength={60}
                className="w-full px-5 py-3.5 bg-gray-50 border border-gray-200 rounded-[1.25rem] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold shadow-sm placeholder:font-medium placeholder:text-gray-400 outline-none text-gray-900"
                placeholder="Timezone"
                value={formData.timezone}
                onChange={e => handleChange('timezone', e.target.value)}
              />
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row justify-end gap-3 border-t border-gray-100 shrink-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-8 py-4 sm:py-3.5 text-[11px] font-bold text-gray-400 uppercase tracking-widest hover:text-gray-900 hover:bg-gray-50 rounded-2xl transition-all focus:ring-4 focus:ring-gray-100 outline-none"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto px-10 py-4 sm:py-3.5 bg-blue-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-2xl hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 flex items-center justify-center min-w-[140px] focus:ring-4 focus:ring-blue-500/30 outline-none"
          >
            {isSubmitting ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : 'Save Details'}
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

export default AddLeadModal;
