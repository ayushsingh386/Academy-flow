import React, { useState, useEffect } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import { X, AlertCircle, Clock, Users, Loader2, Calendar } from 'lucide-react';

interface Demo {
  id: string; lead_id: string; coach_id: string;
  demo_time: string; demo_link?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'MISSED';
  notes: string;
}

interface ScheduleModalProps {
  isOpen: boolean; onClose: () => void;
  editingDemo: Demo | null;
  onSuccess: () => void;
  defaultLeadId?: string;
}

const ScheduleDemoModal: React.FC<ScheduleModalProps> = ({ isOpen, onClose, editingDemo, onSuccess, defaultLeadId }) => {
  const [formData, setFormData] = useState({ lead_id: '', coach_id: '', scheduled_at: '', notes: '', demo_link: '' });
  const [leadsList, setLeadsList] = useState<{ id: string; student_name: string; parent_name: string; }[]>([]);
  const [coachesList, setCoachesList] = useState<{ id: string; name: string; calendly_link?: string; }[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const isEdit = !!editingDemo;

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    if (editingDemo) {
      setFormData({
        lead_id: editingDemo.lead_id || defaultLeadId || '',
        coach_id: editingDemo.coach_id,
        scheduled_at: editingDemo.demo_time ? new Date(editingDemo.demo_time).toISOString().slice(0, 16) : '',
        notes: editingDemo.notes || '',
        demo_link: editingDemo.demo_link || ''
      });
    } else {
      setFormData({ lead_id: defaultLeadId || '', coach_id: '', scheduled_at: '', notes: '', demo_link: '' });
    }
    fetchWithAuth('/leads').then(setLeadsList).catch(() => {});
    fetchWithAuth('/coaches').then(setCoachesList).catch(() => {});
  }, [isOpen, editingDemo, defaultLeadId]);

  const [availabilityConflict, setAvailabilityConflict] = useState<string | null>(null);
  const [availableCoaches, setAvailableCoaches] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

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
    if (!formData.lead_id) errs.lead_id = 'Select student';
    if (!formData.coach_id) errs.coach_id = 'Assign coach';
    if (!formData.scheduled_at) errs.scheduled_at = 'Date/time required';
    if (!isEdit && new Date(formData.scheduled_at) < new Date()) errs.scheduled_at = 'Cannot be in past';
    
    if (availabilityConflict) {
      toast(availabilityConflict, 'error');
      return false;
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
        await fetchWithAuth(`/demos/${editingDemo!.id}`, {
          method: 'PUT',
          body: JSON.stringify({ 
            demo_time: formData.scheduled_at, 
            demo_link: formData.demo_link, 
            notes: formData.notes 
          })
        });
      } else {
        await fetchWithAuth('/demos', {
          method: 'POST',
          body: JSON.stringify({ lead_id: formData.lead_id, coach_id: formData.coach_id, demo_time: formData.scheduled_at, notes: formData.notes, demo_link: formData.demo_link })
        });
      }
      onClose(); onSuccess();
    } catch (err: unknown) {
      setFieldErrors({ submit: err instanceof Error ? err.message : 'Submission failed' });
    } finally { setSubmitting(false); }
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100">
        <div className="px-10 py-7 bg-slate-900 flex justify-between items-center text-white">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">{isEdit ? 'Edit Demo' : 'Book Demo'}</h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-1">Demo Details</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={22} /></button>
        </div>
        <form className="flex flex-col max-h-[75vh]" onSubmit={handleSubmit}>
          <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar" data-lenis-prevent>
            {fieldErrors.submit && <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-xs font-bold">{fieldErrors.submit}</div>}
            
            {(availabilityConflict || checkingAvailability) && (
              <div className="space-y-3 w-full">
                <div className={cn(
                  "p-4 border rounded-[1.5rem] flex items-start gap-4 transition-all w-full",
                  availabilityConflict ? "bg-amber-50 border-amber-100" : "bg-blue-50 border-blue-100"
                )}>
                  <div className={cn(
                    "p-2 rounded-xl bg-white shadow-sm",
                    availabilityConflict ? "text-amber-600" : "text-blue-600"
                  )}>
                    {checkingAvailability ? <Loader2 size={16} className="animate-spin" /> : <AlertCircle size={16} />}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-900">
                      {checkingAvailability ? 'Checking Availability...' : 'Coach Busy'}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">
                      {checkingAvailability ? 'Checking if coach is free...' : availabilityConflict}
                    </p>
                  </div>
                </div>

                {availabilityConflict && (
                  <div className="space-y-3 w-full">
                    {suggestions.length > 0 ? (
                      <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-[1.5rem] w-full text-left">
                        <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-1 flex items-center gap-1.5 text-left">
                          <Clock size={12} className="text-indigo-600" /> Adjust Time (Recommended)
                        </p>
                        <p className="text-[10px] text-slate-500 mb-3 font-medium">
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
                              className="text-[10px] font-bold text-indigo-600 bg-white border border-indigo-200 py-2 px-3 rounded-xl hover:bg-indigo-600 hover:text-white transition-all text-left flex justify-between items-center"
                            >
                              {new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              <span className="text-[8px] uppercase opacity-70">Use this slot →</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-rose-50 border border-rose-100 rounded-[1.5rem] w-full text-left">
                        <p className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                          <AlertCircle size={12} className="text-rose-600" /> Coach Unavailable Today
                        </p>
                        <p className="text-[10px] text-slate-500 font-medium">
                          This coach has no other available slots marked for today.
                        </p>
                      </div>
                    )}

                    {availableCoaches.length > 0 ? (
                      <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-[1.5rem] w-full text-left">
                        <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1.5 text-left">
                          <Users size={12} className="text-emerald-600" /> Change Coach
                        </p>
                        <p className="text-[10px] text-slate-500 mb-3 font-medium">
                          These coaches are available at your selected date and time:
                        </p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {availableCoaches.map((c: any) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setFormData(prev => ({ ...prev, coach_id: c.id }))}
                              className="text-[10px] font-bold text-emerald-600 bg-white border border-emerald-200 py-2 px-3 rounded-xl hover:bg-emerald-600 hover:text-white transition-all text-left flex justify-between items-center"
                            >
                              {c.name}
                              <span className="text-[8px] uppercase opacity-70">Assign Coach →</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      suggestions.length === 0 && (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] w-full text-left">
                          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                            <X size={12} className="text-slate-500" /> No Alternative Coaches
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            No other coaches have marked availability for this date and time.
                          </p>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block ml-1">Select Student</label>
                <select
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all font-bold text-sm"
                  value={formData.lead_id} onChange={e => setFormData(prev => ({ ...prev, lead_id: e.target.value }))}
                  disabled={isEdit || !!defaultLeadId}
                >
                  <option value="">Choose student...</option>
                  {leadsList.map(l => <option key={l.id} value={l.id}>{l.student_name} ({l.parent_name})</option>)}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block ml-1">Assign Coach</label>
                <select
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all font-bold text-sm"
                  value={formData.coach_id} onChange={e => setFormData(prev => ({ ...prev, coach_id: e.target.value }))}
                  disabled={isEdit}
                >
                  <option value="">Select coach...</option>
                  {coachesList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block ml-1">Demo Date & Time</label>
                <input type="datetime-local"
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all font-bold text-sm"
                  value={formData.scheduled_at} onChange={e => setFormData(prev => ({ ...prev, scheduled_at: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block ml-1">Online Class Link</label>
                <input type="url" placeholder="https://..."
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all font-bold text-sm"
                  value={formData.demo_link} onChange={e => setFormData(prev => ({ ...prev, demo_link: e.target.value }))}
                />
              </div>
            </div>
          </div>
          {formData.coach_id && formData.lead_id && (() => {
            const selectedCoach = coachesList.find(c => c.id === formData.coach_id);
            const selectedLead = leadsList.find(l => l.id === formData.lead_id);
            if (selectedCoach && selectedCoach.calendly_link) {
              const prefilledUrl = `${selectedCoach.calendly_link}?name=${encodeURIComponent(selectedLead?.parent_name || 'Parent')}&email=${encodeURIComponent((selectedLead as any)?.email || '')}&a1=${encodeURIComponent((selectedLead as any)?.phone || '')}`;
              return (
                <div className="p-8 pt-0 pb-4">
                  <a
                    href={prefilledUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 bg-amber-500 hover:bg-amber-600 text-white rounded-[1.5rem] text-center text-xs font-bold uppercase tracking-wider block shadow-md flex items-center justify-center gap-2"
                  >
                    📅 Schedule via Calendly
                  </a>
                </div>
              );
            }
            return null;
          })()}

          <div className="p-8 pt-0">
            <button type="submit" disabled={submitting || checkingAvailability || !!availabilityConflict}
              className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.2em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
              {isEdit ? 'Save Changes' : 'Book Demo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ScheduleDemoModal;
