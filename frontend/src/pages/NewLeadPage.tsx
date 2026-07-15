import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLeads } from '../hooks/useLeads';
import { useToast } from '../context/ToastContext';
import { STAGES, type LeadStage } from '../types';
import { ChevronLeft, Save, Loader2 } from 'lucide-react';

const SOURCES = [
  'Website', 'Google Ads', 'Facebook Ads', 'Referral', 
  'Instagram', 'Organic Search', 'Cold Outreach', 'WhatsApp'
];

const NewLeadPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { addLead, updateLead, leads } = useLeads();
  const { toast } = useToast();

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
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load existing lead details if editing
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const lead = leads.find(l => l.id === id);
    if (lead) {
      setFormData({
        studentName: lead.studentName || '',
        parentName: lead.parentName || '',
        phone: lead.phone || '',
        email: lead.email || '',
        stage: lead.stage || 'New',
        source: lead.source || 'Website',
        studentAge: lead.student_age ? String(lead.student_age) : '',
        studentLevel: lead.student_level || 'Beginner',
        country: lead.country || 'India',
        timezone: lead.timezone || 'Asia/Kolkata',
      });
    } else {
      toast('Lead details not found', 'error');
      navigate('/leads');
    }
    setLoading(false);
  }, [id, leads, navigate, toast]);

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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.studentName.trim()) newErrors.studentName = 'Student name is required';
    if (!formData.parentName.trim()) newErrors.parentName = 'Parent name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        student_name: formData.studentName.trim(),
        parent_name: formData.parentName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        stage: formData.stage,
        source: formData.source,
        student_age: formData.studentAge ? parseInt(formData.studentAge, 10) : null,
        student_level: formData.studentLevel,
        country: formData.country,
        timezone: formData.timezone
      };

      if (isEdit) {
        await updateLead(id!, {
          studentName: payload.student_name,
          parentName: payload.parent_name,
          phone: payload.phone,
          email: payload.email || undefined,
          stage: payload.stage,
          source: payload.source,
          student_age: payload.student_age || undefined,
          student_level: payload.student_level as any,
          country: payload.country,
          timezone: payload.timezone
        });
        toast('Lead updated successfully', 'success');
      } else {
        await addLead({
          studentName: payload.student_name,
          parentName: payload.parent_name,
          phone: payload.phone,
          email: payload.email || undefined,
          stage: payload.stage,
          source: payload.source,
          student_age: payload.student_age || undefined,
          student_level: payload.student_level as any,
          country: payload.country,
          timezone: payload.timezone
        });
        toast('Lead added successfully', 'success');
      }
      navigate('/leads');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Operation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400";
  const selectCls = `${inputCls} cursor-pointer`;
  const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Back button */}
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header card matching Edit Batch style */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-blue-600 p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{isEdit ? 'Edit Lead Profile' : 'Add New Lead'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">{isEdit ? 'Update details of the prospective student inquiry.' : 'Log a new inquiry received from web forms, ads, or direct messaging.'}</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-12 text-center">
          <Loader2 size={28} className="animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-slate-500 font-semibold text-sm">Loading details...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          {errors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-xs font-bold">
              {errors.submit}
            </div>
          )}

          {/* Form Fields Card */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Student Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Magnus Carlsen"
                  className={inputCls}
                  value={formData.studentName}
                  onChange={e => setFormData(prev => ({ ...prev, studentName: e.target.value }))}
                />
                {errors.studentName && <p className="text-xs text-rose-600 font-bold">{errors.studentName}</p>}
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Parent Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Henrik Carlsen"
                  className={inputCls}
                  value={formData.parentName}
                  onChange={e => setFormData(prev => ({ ...prev, parentName: e.target.value }))}
                />
                {errors.parentName && <p className="text-xs text-rose-600 font-bold">{errors.parentName}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>WhatsApp/Phone <span className="text-rose-500">*</span></label>
                <input
                  type="tel"
                  placeholder="e.g. +91 9988776655"
                  className={inputCls}
                  value={formData.phone}
                  onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                />
                {errors.phone && <p className="text-xs text-rose-600 font-bold">{errors.phone}</p>}
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Email Address</label>
                <input
                  type="email"
                  placeholder="e.g. parent@example.com"
                  className={inputCls}
                  value={formData.email}
                  onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Current Status <span className="text-rose-500">*</span></label>
                <select
                  className={selectCls}
                  value={formData.stage}
                  onChange={e => setFormData(prev => ({ ...prev, stage: e.target.value as LeadStage }))}
                >
                  {STAGES.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>How did they find us?</label>
                <select
                  className={selectCls}
                  value={formData.source}
                  onChange={e => setFormData(prev => ({ ...prev, source: e.target.value }))}
                >
                  {SOURCES.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Student Age</label>
                <input
                  type="number"
                  placeholder="e.g. 10"
                  className={inputCls}
                  value={formData.studentAge}
                  onChange={e => setFormData(prev => ({ ...prev, studentAge: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Student level</label>
                <select
                  className={selectCls}
                  value={formData.studentLevel}
                  onChange={e => setFormData(prev => ({ ...prev, studentLevel: e.target.value }))}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Country</label>
                <select
                  className={selectCls}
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
                </select>
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Timezone</label>
                <input
                  type="text"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold outline-none text-slate-500 cursor-not-allowed"
                  value={formData.timezone}
                  disabled
                />
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 bg-blue-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {isEdit ? 'Save Changes' : 'Save Lead'}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default NewLeadPage;
