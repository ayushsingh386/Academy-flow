import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  Calendar, Clock, CheckCircle, X, AlertCircle, Plus, 
  Edit2, MessageSquare, Loader2, Trash2, TrendingUp,
  MoreVertical, ExternalLink, Mail, Phone, Search, Users,
  MessageCircle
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
              fetchWithAuth(`/coaches/${formData.coach_id}/suggestions`).catch(() => []),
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

                {availabilityConflict && suggestions.length > 0 && (
                  <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-[1.5rem] w-full text-left">
                    <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-2 flex items-center gap-1.5 text-left">
                      <CheckCircle size={12} className="text-indigo-600" /> Smart Suggestions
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
                )}

                {availabilityConflict && availableCoaches.length > 0 && (
                  <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-[1.5rem] w-full text-left">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1.5 text-left">
                      <Users size={12} className="text-emerald-600" /> Alternative Available Coaches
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

  const openEdit = (demo: Demo) => { setEditingDemo(demo); setIsScheduleOpen(true); setActiveMenu(null); };
  const openNew  = () => { setEditingDemo(null); setIsScheduleOpen(true); };

  const handleDelete = async (demo: Demo) => {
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
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12 px-4 md:px-0">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50/40 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200">
              <Calendar className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Demo Management</h1>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                {filteredDemos.length} session{filteredDemos.length !== 1 ? 's' : ''} found
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 relative">
          {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
            <button onClick={openNew}
              className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-xl active:scale-95 group">
              <Plus size={16} className="group-hover:rotate-90 transition-transform" /> 
              Book New Demo
            </button>
          )}
        </div>
      </div>

      {/* Control Bar: Filters & Search */}
      <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col lg:flex-row gap-6 items-center">
        {/* Status Tabs */}
        <div className="flex bg-slate-50 p-1.5 rounded-2xl w-full lg:w-fit border border-slate-100 overflow-x-auto scrollbar-hide">
          {(['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED'] as const).map(s => (
            <button 
              key={s}
              onClick={() => setFilterStatus(s)}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                filterStatus === s 
                  ? "bg-white text-blue-600 shadow-md border border-slate-100" 
                  : "text-slate-400 hover:text-slate-600"
              )}
            >
              {s === 'SCHEDULED' ? 'Upcoming' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Visibility Toggle */}
        {(role === 'Coach' || role === 'Admin' || role === 'Owner') && (
          <div className="flex bg-slate-50 p-1.5 rounded-2xl w-full lg:w-fit border border-slate-100">
            <button 
              onClick={() => setFilterMode('my')}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                filterMode === 'my' ? "bg-white text-blue-600 shadow-sm border border-slate-100" : "text-slate-400"
              )}
            >
              My Demos
            </button>
            <button 
              onClick={() => setFilterMode('all')}
              className={cn(
                "px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                filterMode === 'all' ? "bg-white text-slate-900 shadow-sm border border-slate-100" : "text-slate-400"
              )}
            >
              All Demos
            </button>
          </div>
        )}

        {/* Search */}
        <div className="relative flex-1 w-full group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search by student or coach..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-14 pr-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all font-bold text-sm placeholder:text-slate-300"
          />
        </div>
      </div>

      {/* Main List */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-white rounded-[2.5rem] animate-pulse border border-slate-100" />
          ))
        ) : filteredDemos.length === 0 ? (
          <div className="bg-white rounded-[3rem] p-20 border border-slate-100 text-center shadow-sm">
            <div className="flex flex-col items-center gap-4">
              <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                <Calendar size={48} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 uppercase italic">No Demos Found</h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Try adjusting your filters or schedule a new one</p>
              </div>
            </div>
          </div>
        ) : (
          filteredDemos.map((demo) => {
            const status = getStatusConfig(demo.status);
            return (
              <div key={demo.id} className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/40 transition-all group relative">
                <div className="flex flex-col md:flex-row items-center p-6 gap-6">
                  {/* Student Info */}
                  <div className="flex items-center gap-5 flex-1 min-w-0 w-full md:w-auto">
                    <div className="w-16 h-16 rounded-[1.8rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-0.5 shadow-lg group-hover:rotate-3 transition-transform flex-shrink-0">
                      <div className="w-full h-full rounded-[1.7rem] bg-white flex items-center justify-center font-bold text-blue-600 text-xl uppercase italic">
                        {demo.leads?.student_name?.charAt(0) || '?'}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 tracking-tight truncate">{demo.leads?.student_name}</h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Users size={12} className="text-slate-300" />
                          {demo.leads?.parent_name}
                        </span>
                        <div className="flex gap-3">
                          <a href={`tel:${demo.leads?.phone}`} className="text-slate-300 hover:text-blue-600 transition-colors"><Phone size={12} /></a>
                          <a href={`mailto:${demo.leads?.email}`} className="text-slate-300 hover:text-blue-600 transition-colors"><Mail size={12} /></a>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Schedule Info */}
                  <div className="flex items-center gap-8 w-full md:w-auto justify-between md:justify-end">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <Clock size={16} className="text-blue-500" />
                        {new Date(demo.demo_time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] ml-6">
                        {new Date(demo.demo_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 items-end">
                      <div className={cn(
                        "flex items-center gap-2 px-4 py-2 rounded-full border text-[9px] font-bold uppercase tracking-widest",
                        status.bg, status.color, "border-current/10 shadow-sm"
                      )}>
                        <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", status.dot)} />
                        {demo.status}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase italic mt-1">
                         Coach: {demo.coaches?.name}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-3 w-full md:w-auto justify-end border-t md:border-t-0 pt-4 md:pt-0">
                    {demo.status === 'SCHEDULED' && (
                      <button 
                        onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); }}
                        className="flex-1 md:flex-none px-6 py-3 bg-emerald-600 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 active:scale-95"
                      >
                        <CheckCircle size={16} />
                        Mark Done
                      </button>
                    )}

                    {demo.status === 'COMPLETED' && (role === 'Admin' || role === 'Owner') && (
                      <button 
                        onClick={() => { setSelectedDemo(demo); setIsConversionOpen(true); }}
                        className="flex-1 md:flex-none px-6 py-3 bg-blue-600 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 active:scale-95"
                      >
                        <TrendingUp size={16} />
                        Convert
                      </button>
                    )}

                    <div className="relative">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setActiveMenu(activeMenu === demo.id ? null : demo.id); }}
                        className="p-4 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-2xl transition-all border border-transparent hover:border-slate-100"
                      >
                        <MoreVertical size={20} />
                      </button>

                      {activeMenu === demo.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                          <div className="absolute right-0 top-16 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left overflow-hidden">
                            {demo.demo_link && (
                              <a 
                                href={demo.demo_link} 
                                target="_blank" 
                                rel="noreferrer"
                                className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors"
                              >
                                <ExternalLink size={16} />
                                Join Class
                              </a>
                            )}
                            <a 
                              href={getWhatsAppLink(demo.leads.phone, `Hello ${demo.leads.parent_name}! 👋 Your chess demo session for ${demo.leads.student_name} is confirmed for ${new Date(demo.demo_time).toLocaleString()}. Here is the link to join: ${demo.demo_link || 'Link will be shared shortly'}. See you there! ♟️`)} 
                              target="_blank" 
                              rel="noreferrer"
                              className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors"
                              onClick={() => setActiveMenu(null)}
                            >
                              <MessageCircle size={16} />
                              WhatsApp Confirm
                            </a>
                            {demo.status === 'COMPLETED' && (
                              <a 
                                href={getWhatsAppLink(demo.leads.phone, `Hello ${demo.leads.parent_name}! We hope ${demo.leads.student_name} enjoyed the chess demo! 👋 Would you like to proceed with the enrollment? We have a new batch starting soon! 🚀`)} 
                                target="_blank" 
                                rel="noreferrer"
                                className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors"
                                onClick={() => setActiveMenu(null)}
                              >
                                <MessageCircle size={16} />
                                WhatsApp Follow-up
                              </a>
                            )}
                            <button 
                              onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); setActiveMenu(null); }}
                              className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors"
                            >
                              <MessageSquare size={16} />
                              {demo.status === 'COMPLETED' ? 'View Feedback' : 'Add Notes'}
                            </button>
                            <div className="border-t border-slate-50 my-1" />
                            {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
                              <>
                                <button 
                                  onClick={() => openEdit(demo)}
                                  className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors"
                                >
                                  <Edit2 size={16} />
                                  Edit Session
                                </button>
                                <button 
                                  onClick={() => handleDelete(demo)}
                                  className="w-full px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                                >
                                  <Trash2 size={16} />
                                  Delete Permanently
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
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
