import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import { ChevronLeft, AlertCircle, Clock, Users, Loader2, Calendar } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface Lead {
  id: string;
  student_name: string;
  parent_name: string;
}

interface Coach {
  id: string;
  name: string;
  calendly_link?: string;
}

const NewDemoPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const leadIdQuery = searchParams.get('leadId');
  const isEdit = !!id;
  const { toast } = useToast();
  const { academy } = useAuth();

  const [formData, setFormData] = useState({
    lead_id: '',
    coach_id: '',
    scheduled_at: '',
    notes: '',
    demo_link: ''
  });

  const [leadsList, setLeadsList] = useState<Lead[]>([]);
  const [coachesList, setCoachesList] = useState<Coach[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [availabilityConflict, setAvailabilityConflict] = useState<string | null>(null);
  const [availableCoaches, setAvailableCoaches] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // Load leads and coaches
  useEffect(() => {
    if (!academy) return;
    const loadFormData = async () => {
      try {
        setLoading(true);
        const [leadsData, coachesData] = await Promise.all([
          fetchWithAuth('/leads'),
          fetchWithAuth('/coaches')
        ]);
        setLeadsList(leadsData || []);
        setCoachesList(coachesData || []);
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load options', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadFormData();
  }, [academy, toast]);

  // Load existing demo details if editing
  useEffect(() => {
    if (!id || !academy) return;
    const loadDemo = async () => {
      try {
        setLoading(true);
        const demos: any[] = await fetchWithAuth('/demos');
        const d = demos?.find((item: any) => item.id === id);
        if (d) {
          setFormData({
            lead_id: d.lead_id || '',
            coach_id: d.coach_id || '',
            scheduled_at: d.demo_time ? new Date(d.demo_time).toISOString().slice(0, 16) : '',
            notes: d.notes || '',
            demo_link: d.demo_link || ''
          });
        } else {
          toast('Demo details not found', 'error');
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load demo details', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadDemo();
  }, [id, academy, toast]);

  // Set default lead from query param if adding new demo
  useEffect(() => {
    if (!isEdit && leadIdQuery) {
      setFormData(prev => ({ ...prev, lead_id: leadIdQuery }));
    }
  }, [isEdit, leadIdQuery]);

  // Availability check effect
  useEffect(() => {
    if (formData.coach_id && formData.scheduled_at) {
      const check = async () => {
        try {
          setCheckingAvailability(true);
          setAvailableCoaches([]);
          const res = await fetchWithAuth(`/coaches/${formData.coach_id}/availability-check?time=${formData.scheduled_at}`);
          if (res && !res.available) {
            setAvailabilityConflict(res.reason || 'Coach is not available at this time');
            const [suggs, avails] = await Promise.all([
              fetchWithAuth(`/coaches/${formData.coach_id}/suggestions?time=${formData.scheduled_at}`).catch(() => []),
              fetchWithAuth(`/coaches/available-at-time?time=${formData.scheduled_at}`).catch(() => [])
            ]);
            setSuggestions(suggs || []);
            setAvailableCoaches((avails || []).filter((c: any) => c.id !== formData.coach_id));
          } else {
            setAvailabilityConflict(null);
            setSuggestions([]);
            setAvailableCoaches([]);
          }
        } catch (err) {
          console.error('Availability check failed', err);
        } finally {
          setCheckingAvailability(false);
        }
      };
      check();
    } else {
      setAvailabilityConflict(null);
      setSuggestions([]);
      setAvailableCoaches([]);
    }
  }, [formData.coach_id, formData.scheduled_at]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.lead_id) errs.lead_id = 'Student is required';
    if (!formData.coach_id) errs.coach_id = 'Coach is required';
    if (!formData.scheduled_at) errs.scheduled_at = 'Demo date and time is required';
    if (!isEdit && new Date(formData.scheduled_at) < new Date()) errs.scheduled_at = 'Cannot schedule in the past';

    if (availabilityConflict) {
      toast(availabilityConflict, 'error');
      return false;
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (checkingAvailability) {
      toast('Verifying availability...', 'error');
      return;
    }
    if (availabilityConflict) {
      toast(`Conflict: ${availabilityConflict}`, 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (isEdit) {
        await fetchWithAuth(`/demos/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            demo_time: formData.scheduled_at,
            demo_link: formData.demo_link,
            notes: formData.notes
          })
        });
        toast('Demo session updated successfully', 'success');
      } else {
        await fetchWithAuth('/demos', {
          method: 'POST',
          body: JSON.stringify({
            lead_id: formData.lead_id,
            coach_id: formData.coach_id,
            demo_time: formData.scheduled_at,
            notes: formData.notes,
            demo_link: formData.demo_link
          })
        });
        toast('Demo scheduled successfully', 'success');
      }
      navigate('/demos');
    } catch (err: unknown) {
      setFieldErrors({ submit: err instanceof Error ? err.message : 'Submission failed' });
      toast(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400";
  const selectCls = `${inputCls} cursor-pointer`;
  const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

  const selectedCoach = coachesList.find(c => c.id === formData.coach_id);
  const selectedLead = leadsList.find(l => l.id === formData.lead_id);
  const calendlyUrl = selectedCoach?.calendly_link
    ? `${selectedCoach.calendly_link}?name=${encodeURIComponent(selectedLead?.student_name || 'Parent')}&email=${encodeURIComponent((selectedLead as any)?.email || '')}&a1=${encodeURIComponent((selectedLead as any)?.phone || '')}`
    : null;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Back button */}
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header card matching Edit Batch style */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-blue-600 p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{isEdit ? 'Edit Demo' : 'Book New Demo'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">{isEdit ? 'Update scheduled demo timing and meeting links.' : 'Schedule a live chess demo with a coach for a prospective student.'}</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-12 text-center">
          <Loader2 size={28} className="animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-slate-500 font-semibold text-sm">Loading options...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          {fieldErrors.submit && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-xs font-bold">
              {fieldErrors.submit}
            </div>
          )}

          {/* Availability Status Cards */}
          {(availabilityConflict || checkingAvailability) && (
            <div className="space-y-3 w-full">
              <div className={cn(
                "p-4 border rounded-2xl flex items-start gap-4 transition-all w-full",
                availabilityConflict ? "bg-amber-50/50 border-amber-200" : "bg-blue-50/50 border-blue-200"
              )}>
                <div className={cn(
                  "p-2 rounded-xl bg-white shadow-sm shrink-0",
                  availabilityConflict ? "text-amber-600" : "text-blue-600"
                )}>
                  {checkingAvailability ? <Loader2 size={16} className="animate-spin" /> : <AlertCircle size={16} />}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    {checkingAvailability ? 'Checking Availability...' : 'Coach Busy'}
                  </p>
                  <p className="text-xs text-slate-500 font-semibold mt-1">
                    {checkingAvailability ? 'Checking if coach is free...' : availabilityConflict}
                  </p>
                </div>
              </div>

              {availabilityConflict && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {suggestions.length > 0 && (
                    <div className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-2xl w-full text-left">
                      <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Clock size={12} className="text-indigo-600" /> Adjust Time (Recommended)
                      </p>
                      <p className="text-[11px] text-slate-500 mb-3 font-semibold">
                        The coach is busy at the selected time, but has other available slots today:
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {suggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const d = new Date(s);
                              const localVal = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                              setFormData(prev => ({ ...prev, scheduled_at: localVal }));
                            }}
                            className="text-[11px] font-bold text-indigo-600 bg-white border border-indigo-200 py-2 px-3 rounded-xl hover:bg-indigo-600 hover:text-white transition-all text-left flex justify-between items-center cursor-pointer"
                          >
                            {new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            <span className="text-[9px] uppercase opacity-75">Use slot →</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {availableCoaches.length > 0 && (
                    <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-2xl w-full text-left">
                      <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Users size={12} className="text-emerald-600" /> Change Coach
                      </p>
                      <p className="text-[11px] text-slate-500 mb-3 font-semibold">
                        These coaches are available at your selected date and time:
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {availableCoaches.map((c: any) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, coach_id: c.id }))}
                            className="text-[11px] font-bold text-emerald-600 bg-white border border-emerald-200 py-2 px-3 rounded-xl hover:bg-emerald-600 hover:text-white transition-all text-left flex justify-between items-center cursor-pointer"
                          >
                            {c.name}
                            <span className="text-[9px] uppercase opacity-75">Assign →</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Form Fields Card */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Select Student <span className="text-rose-500">*</span></label>
                <select
                  className={cn(selectCls, "disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed")}
                  value={formData.lead_id}
                  onChange={e => setFormData(prev => ({ ...prev, lead_id: e.target.value }))}
                  disabled={isEdit || !!leadIdQuery}
                >
                  <option value="">Choose student...</option>
                  {leadsList.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.student_name} ({l.parent_name})
                    </option>
                  ))}
                </select>
                {fieldErrors.lead_id && <p className="text-xs text-rose-600 font-bold">{fieldErrors.lead_id}</p>}
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Assign Coach <span className="text-rose-500">*</span></label>
                <select
                  className={cn(selectCls, "disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed")}
                  value={formData.coach_id}
                  onChange={e => setFormData(prev => ({ ...prev, coach_id: e.target.value }))}
                  disabled={isEdit}
                >
                  <option value="">Select coach...</option>
                  {coachesList.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.coach_id && <p className="text-xs text-rose-600 font-bold">{fieldErrors.coach_id}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Demo Date & Time <span className="text-rose-500">*</span></label>
                <input
                  type="datetime-local"
                  className={inputCls}
                  value={formData.scheduled_at}
                  onChange={e => setFormData(prev => ({ ...prev, scheduled_at: e.target.value }))}
                />
                {fieldErrors.scheduled_at && <p className="text-xs text-rose-600 font-bold">{fieldErrors.scheduled_at}</p>}
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Online Class Link</label>
                <input
                  type="url"
                  placeholder="https://meet.google.com/..."
                  className={inputCls}
                  value={formData.demo_link}
                  onChange={e => setFormData(prev => ({ ...prev, demo_link: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={labelCls}>Notes / Description</label>
              <textarea
                placeholder="Add special instructions, Chess.com level info, or coach prep notes..."
                className={cn(inputCls, "h-28 resize-none")}
                value={formData.notes}
                onChange={e => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>
          </div>

          {/* Calendly Integration helper */}
          {calendlyUrl && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-center sm:text-left">
                <h4 className="text-sm font-bold text-amber-800">Calendly Availability Configured</h4>
                <p className="text-xs font-semibold text-amber-600 mt-0.5">This coach supports booking directly via Calendly with pre-filled student details.</p>
              </div>
              <a
                href={calendlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-sm"
              >
                <Calendar size={14} /> Book via Calendly
              </a>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting || checkingAvailability || !!availabilityConflict}
              className="px-6 py-3 bg-blue-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Calendar size={14} />}
              {isEdit ? 'Save Changes' : 'Book Demo'}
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

export default NewDemoPage;
