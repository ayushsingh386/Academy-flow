import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  Calendar, Clock, CheckCircle, X, AlertCircle, Plus, 
  Edit2, MessageSquare, Loader2, Trash2, TrendingUp,
  MoreVertical, ExternalLink, Mail, Phone, Search, Users,
  MessageCircle, RefreshCw
} from 'lucide-react';
import ConversionDecisionModal from '../components/ConversionDecisionModal';
import { useToast } from '../context/ToastContext';
import { cn, getWhatsAppLink } from '../lib/utils';

interface Demo {
  id: string; lead_id: string; coach_id: string;
  demo_time: string; demo_link?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'MISSED';
  notes: string;
  feedback_conversion_decision?: 'CONVERTED' | 'NOT_CONVERTED' | 'PENDING';
  leads: { student_name: string; parent_name: string; stage: string; email: string; phone: string; };
  coaches: { name: string; email?: string; };
}

const getStatusConfig = (status: string) => {
  switch (status) {
    case 'SCHEDULED':  return { color: 'text-blue-600', bg: 'bg-blue-50', dot: 'bg-blue-500' };
    case 'COMPLETED':  return { color: 'text-emerald-600', bg: 'bg-emerald-50', dot: 'bg-emerald-500' };
    case 'CANCELLED':  return { color: 'text-rose-600', bg: 'bg-rose-50', dot: 'bg-rose-500' };
    case 'MISSED':     return { color: 'text-amber-600', bg: 'bg-amber-50', dot: 'bg-amber-500' };
    default:           return { color: 'text-slate-600', bg: 'bg-slate-50', dot: 'bg-slate-400' };
  }
};

// ─────────────────────────────────────────────
// Schedule / Edit Modal
// ─────────────────────────────────────────────
interface ScheduleModalProps {
  isOpen: boolean; onClose: () => void;
  editingDemo: Demo | null;
  onSuccess: () => void;
}
const ScheduleDemoModal: React.FC<ScheduleModalProps> = ({ isOpen, onClose, editingDemo, onSuccess }) => {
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
        lead_id: editingDemo.lead_id,
        coach_id: editingDemo.coach_id,
        scheduled_at: editingDemo.demo_time ? new Date(editingDemo.demo_time).toISOString().slice(0, 16) : '',
        notes: editingDemo.notes || '',
        demo_link: editingDemo.demo_link || ''
      });
    } else {
      setFormData({ lead_id: '', coach_id: '', scheduled_at: '', notes: '', demo_link: '' });
    }
    fetchWithAuth('/leads').then(setLeadsList).catch(() => {});
    fetchWithAuth('/coaches').then(setCoachesList).catch(() => {});
  }, [isOpen, editingDemo]);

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
            // Fetch both suggestions and alternative coaches in parallel
            const [suggs, avails] = await Promise.all([
              fetchWithAuth(`/coaches/${formData.coach_id}/suggestions?time=${formData.scheduled_at}`).catch(() => []),
              fetchWithAuth(`/coaches/available-at-time?time=${formData.scheduled_at}`).catch(() => [])
            ]);
            setSuggestions(suggs || []);
            // Filter out current coach from alternative list just in case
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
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
                  disabled={isEdit}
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

// ─────────────────────────────────────────────
// Feedback Modal
// ─────────────────────────────────────────────
interface FeedbackModalProps {
  isOpen: boolean; onClose: () => void;
  selectedDemo: Demo | null; onSuccess: () => void;
}
const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, selectedDemo, onSuccess }) => {
  const [formData, setFormData] = useState({
    skill_level: 'Beginner',
    interest_level: 'High',
    recommendation: '',
    conversion_probability: '80',
    parent_response: '',
    recommended_batch: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    if (!formData.recommendation.trim()) return false;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setSubmitting(true);
      await fetchWithAuth(`/demos/${selectedDemo?.id}/feedback`, { method: 'POST', body: JSON.stringify(formData) });
      onClose(); onSuccess();
    } catch (err: unknown) {
       console.error('Feedback submission failed:', err);
    }
    finally { setSubmitting(false); }
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100">
        <div className="px-10 py-7 bg-slate-900 flex justify-between items-center text-white">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">Demo Feedback</h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-1">How was the demo?</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={22} /></button>
        </div>
        <form className="flex flex-col max-h-[80vh]" onSubmit={handleSubmit}>
          <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar" data-lenis-prevent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Skill Rating</label>
                <select className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm"
                  value={formData.skill_level} onChange={e => setFormData(prev => ({ ...prev, skill_level: e.target.value }))}>
                  <option>Beginner</option><option>Adv Beginner</option><option>Intermediate</option>
                  <option>Semi-Advance</option><option>Advance-A</option><option>Advance-B</option>
                  <option>Expert</option><option>Master</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Enthusiasm</label>
                <select className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm"
                  value={formData.interest_level} onChange={e => setFormData(prev => ({ ...prev, interest_level: e.target.value }))}>
                  <option>High</option><option>Medium</option><option>Low</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Parent's Response</label>
              <select className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-bold text-sm"
                value={formData.parent_response} onChange={e => setFormData(prev => ({ ...prev, parent_response: e.target.value }))}>
                <option value="">Select a response...</option>
                <option>Highly Interested</option><option>Asking Questions</option><option>Neutral</option>
                <option>Not Sure</option><option>Will decide later</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Coach's Comments</label>
              <textarea
                className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none font-medium text-sm h-32 resize-none"
                value={formData.recommendation} onChange={e => setFormData(prev => ({ ...prev, recommendation: e.target.value }))}
                placeholder="Write about the student's performance..."
              />
            </div>
          </div>
          <div className="p-8 pt-0">
            <button type="submit" disabled={submitting}
              className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
              Submit Feedback
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const DemosPage: React.FC = () => {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [demos, setDemos] = useState<Demo[]>([]);
  const [loading, setLoading] = useState(true);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isConversionOpen, setIsConversionOpen] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<Demo | null>(null);
  const [editingDemo, setEditingDemo] = useState<Demo | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'my'>(role === 'Coach' ? 'my' : 'all');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDemos = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/demos');
      setDemos(data || []);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadDemos(); }, [loadDemos]);

  const filteredDemos = React.useMemo(() => {
    let result = demos;
    
    // Role based filter
    if (filterMode === 'my') {
      result = result.filter(d => d.coaches?.email === user?.email);
    }
    
    // Status filter
    if (filterStatus !== 'ALL') {
      result = result.filter(d => d.status === filterStatus);
    }

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(d => 
        d.leads?.student_name?.toLowerCase().includes(q) || 
        d.coaches?.name?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [demos, filterMode, filterStatus, searchQuery, user?.email]);

  const openEdit = (demo: any) => { setEditingDemo(demo); setIsScheduleOpen(true); setActiveMenu(null); };
  const openNew  = () => { setEditingDemo(null); setIsScheduleOpen(true); };

  const handleDelete = async (demo: any) => {
    if (!window.confirm(`Permanently purge demo session record for ${demo.leads.student_name}?`)) return;
    try {
      await fetchWithAuth(`/demos/${demo.id}`, { method: 'DELETE' });
      loadDemos();
      setActiveMenu(null);
      toast('Demo record deleted', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {/* Header Section */}
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <Calendar size={20} strokeWidth={2.5} />
            </div>
            Demo Management
          </h1>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-blue-100 bg-blue-50 text-blue-600">
            {filteredDemos.length} session{filteredDemos.length !== 1 ? 's' : ''} found
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
            <button onClick={openNew}
              className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md active:scale-95 group"
            >
              <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
              Book New Demo
            </button>
          )}
          <button 
            onClick={loadDemos}
            className="p-2 bg-white text-slate-400 hover:text-blue-600 rounded-lg border border-slate-200 shadow-sm transition-all"
            aria-label="Refresh demos"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </header>

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
            {/* Status Tabs */}
            <div className="flex gap-1 p-1 bg-slate-200/50 rounded-lg w-full sm:w-auto">
              {(['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED'] as const).map(s => (
                <button 
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                    filterStatus === s 
                      ? "bg-white text-blue-600 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  {s === 'SCHEDULED' ? 'Upcoming' : s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            {/* Visibility Toggle */}
            {(role === 'Coach' || role === 'Admin' || role === 'Owner') && (
              <div className="flex gap-1 p-1 bg-slate-200/50 rounded-lg w-full sm:w-auto">
                <button 
                  onClick={() => setFilterMode('my')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                    filterMode === 'my' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  My Demos
                </button>
                <button 
                  onClick={() => setFilterMode('all')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                    filterMode === 'all' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  All Demos
                </button>
              </div>
            )}
          </div>

          <div className="relative w-full lg:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500" size={14} />
            <input 
              type="text" 
              placeholder="Search student or coach..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all font-medium placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Table Data */}
        <div className="overflow-x-auto min-h-[300px]" data-lenis-prevent>
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student Name</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date & Time</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Coach</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Session Status</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-28" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-20" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-md w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredDemos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                      <Calendar size={20} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">No Demos Found</p>
                    <p className="text-xs text-slate-500 mt-1">Adjust filters or schedule a new demo session.</p>
                  </td>
                </tr>
              ) : (
                filteredDemos.map((demo, idx) => {
                  const status = getStatusConfig(demo.status);
                  const isLastRows = idx >= filteredDemos.length - 2 && filteredDemos.length > 3;
                  return (
                    <tr key={demo.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs shrink-0 uppercase italic">
                            {demo.leads?.student_name?.charAt(0) || '?'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">{demo.leads?.student_name}</span>
                              <div className="flex items-center gap-1.5 ml-1">
                                {demo.leads?.phone && (
                                  <a href={`tel:${demo.leads.phone}`} className="text-slate-400 hover:text-blue-600 transition-colors"><Phone size={11} /></a>
                                )}
                                {demo.leads?.email && (
                                  <a href={`mailto:${demo.leads.email}`} className="text-slate-400 hover:text-blue-600 transition-colors"><Mail size={11} /></a>
                                )}
                              </div>
                            </div>
                            <span className="text-[10px] text-slate-400 block font-medium">Parent: {demo.leads?.parent_name || 'N/A'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                            <Clock size={12} className="text-blue-500" />
                            {new Date(demo.demo_time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider ml-4">
                            {new Date(demo.demo_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-700">{demo.coaches?.name || 'Unassigned'}</span>
                          {demo.coaches?.email && (
                            <span className="text-[10px] text-slate-400 font-medium">{demo.coaches.email}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider border gap-1.5", status.color, status.bg, "border-current/15")}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                          {demo.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right relative">
                        <div className="flex items-center justify-end gap-2">
                          {demo.status === 'SCHEDULED' && (
                            <button 
                              onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); }}
                              className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-emerald-100 transition-all flex items-center gap-1 shadow-sm shrink-0"
                            >
                              <CheckCircle size={12} />
                              Mark Done
                            </button>
                          )}

                          {demo.status === 'COMPLETED' && (role === 'Admin' || role === 'Owner') && (
                            <button 
                              onClick={() => { setSelectedDemo(demo); setIsConversionOpen(true); }}
                              className="px-3 py-1 bg-blue-50 border border-blue-200 text-blue-600 rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-blue-100 transition-all flex items-center gap-1 shadow-sm shrink-0"
                            >
                              <TrendingUp size={12} />
                              Convert
                            </button>
                          )}

                          <div className="relative">
                            <button 
                              onClick={(e) => { e.stopPropagation(); setActiveMenu(activeMenu === demo.id ? null : demo.id); }}
                              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all shrink-0"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {activeMenu === demo.id && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                                <div className={cn(
                                  "absolute right-8 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left whitespace-normal",
                                  isLastRows ? "bottom-0 mb-8 origin-bottom-right" : "top-2 mt-0 origin-top-right"
                                )}>
                                  {demo.demo_link && (
                                    <a 
                                      href={demo.demo_link} 
                                      target="_blank" 
                                      rel="noreferrer"
                                      className="w-full px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 flex items-center gap-2 rounded-lg"
                                    >
                                      <ExternalLink size={14} />
                                      Join Class
                                    </a>
                                  )}
                                  <a 
                                    href={getWhatsAppLink(demo.leads?.phone || '', `Hello ${demo.leads?.parent_name}! 👋 Your chess demo session for ${demo.leads?.student_name} is confirmed for ${new Date(demo.demo_time).toLocaleString()}. Here is the link to join: ${demo.demo_link || 'Link will be shared shortly'}. See you there! ♟️`)} 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="w-full px-3 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 rounded-lg"
                                    onClick={() => setActiveMenu(null)}
                                  >
                                    <MessageCircle size={14} />
                                    Confirm WhatsApp
                                  </a>
                                  {demo.status === 'COMPLETED' && (
                                    <a 
                                      href={getWhatsAppLink(demo.leads?.phone || '', `Hello ${demo.leads?.parent_name}! We hope ${demo.leads?.student_name} enjoyed the chess demo! 👋 Would you like to proceed with the enrollment? We have a new batch starting soon! 🚀`)} 
                                      target="_blank" 
                                      rel="noreferrer"
                                      className="w-full px-3 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 rounded-lg"
                                      onClick={() => setActiveMenu(null)}
                                    >
                                      <MessageCircle size={14} />
                                      WhatsApp Follow-up
                                    </a>
                                  )}
                                  <button 
                                    onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); setActiveMenu(null); }}
                                    className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 rounded-lg"
                                  >
                                    <MessageSquare size={14} className="text-slate-400" />
                                    {demo.status === 'COMPLETED' ? 'View Feedback' : 'Add Notes'}
                                  </button>
                                  <div className="h-px bg-slate-100 my-1 mx-2" />
                                  {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
                                    <>
                                      <button 
                                        onClick={() => openEdit(demo)}
                                        className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 rounded-lg"
                                      >
                                        <Edit2 size={14} className="text-slate-400" />
                                        Edit Session
                                      </button>
                                      <button 
                                        onClick={() => handleDelete(demo)}
                                        className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                                      >
                                        <Trash2 size={14} />
                                        Delete Permanently
                                      </button>
                                    </>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} selectedDemo={selectedDemo} onSuccess={loadDemos} />
      <ScheduleDemoModal isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)} editingDemo={editingDemo} onSuccess={loadDemos} />
      <ConversionDecisionModal
        isOpen={isConversionOpen}
        onClose={() => setIsConversionOpen(false)}
        demoId={selectedDemo?.id || ''}
        leadName={selectedDemo?.leads?.student_name || ''}
        onSuccess={loadDemos}
      />
    </div>
  );
};

export default DemosPage;
