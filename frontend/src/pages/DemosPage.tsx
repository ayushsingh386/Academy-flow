import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  Calendar, Clock, CheckCircle, X, AlertCircle, Plus, 
  Edit2, MessageSquare, Loader2, Trash2, TrendingUp,
  MoreVertical, ExternalLink, Mail, Phone
} from 'lucide-react';
import ConversionDecisionModal from '../components/ConversionDecisionModal';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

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
  const [coachesList, setCoachesList] = useState<{ id: string; name: string; }[]>([]);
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
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  useEffect(() => {
    if (formData.coach_id && formData.scheduled_at) {
      const check = async () => {
        try {
          setCheckingAvailability(true);
          const res = await fetchWithAuth(`/coaches/${formData.coach_id}/availability-check?time=${formData.scheduled_at}`);
          if (res && !res.available) {
            setAvailabilityConflict(res.reason || 'Coach is not available at this time');
          } else {
            setAvailabilityConflict(null);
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
              <div className={cn(
                "p-4 border rounded-[1.5rem] flex items-start gap-4 transition-all",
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

          <div className="p-8 pt-0">
            <button type="submit" disabled={submitting || checkingAvailability || !!availabilityConflict}
              className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3">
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
              className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95">
              {submitting ? 'Saving...' : 'Save Feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// Main DemosPage
// ─────────────────────────────────────────────
const DemosPage: React.FC = () => {
  const [demos, setDemos] = useState<Demo[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { role, user } = useAuth();

  const [filterMode, setFilterMode] = useState<'my' | 'all'>(role === 'Coach' ? 'my' : 'all');

  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isConversionOpen, setIsConversionOpen] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<Demo | null>(null);
  const [editingDemo, setEditingDemo] = useState<Demo | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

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
    if (filterMode === 'all') return demos;
    return demos.filter(d => d.coaches?.email === user?.email);
  }, [demos, filterMode, user?.email]);

  const openEdit = (demo: Demo) => { setEditingDemo(demo); setIsScheduleOpen(true); setActiveMenu(null); };
  const openNew  = () => { setEditingDemo(null); setIsScheduleOpen(true); };

  const handleDelete = async (demo: Demo) => {
    if (!window.confirm(`Permanently purge demo session record for ${demo.leads.student_name}?`)) return;
    try {
      await fetchWithAuth(`/demos/${demo.id}`, { method: 'DELETE' });
      loadDemos();
      setActiveMenu(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Calendar className="text-blue-600" size={24} />
            Demo Management
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Schedule and track demo sessions
          </p>
        </div>

        {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
          <button onClick={openNew}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group relative overflow-hidden">
            <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
            Book Demo
          </button>
        )}
      </div>

      {/* Filters */}
      {(role === 'Coach' || role === 'Admin' || role === 'Owner') && (
        <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-2xl w-fit">
          <button 
            onClick={() => setFilterMode('my')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
              filterMode === 'my' ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            My Demos
          </button>
          <button 
            onClick={() => setFilterMode('all')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
              filterMode === 'all' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            All Demos
          </button>
        </div>
      )}

      {/* List View Container */}
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/40 overflow-hidden relative">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Student Name</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Demo Time</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Coach</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Status</th>
                <th className="px-10 py-7 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={5} className="px-10 py-10">
                      <div className="h-10 bg-slate-50 rounded-2xl w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredDemos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-10 py-16 text-center">
                    <div className="flex flex-col items-center justify-center animate-in fade-in duration-500">
                      <img 
                        src="/illustrations/empty-leads.png" 
                        alt="No Demos" 
                        className="w-56 h-56 object-contain opacity-80 mb-2"
                      />
                      <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">No Demo Sessions</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1 italic">Schedule your first demo session</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDemos.map((demo) => {
                  const status = getStatusConfig(demo.status);
                  return (
                    <tr key={demo.id} className="hover:bg-slate-50/80 transition-all group">
                      <td className="px-10 py-7">
                        <div className="flex items-center gap-5">
                          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 p-0.5 shadow-lg group-hover:rotate-3 transition-transform">
                            <div className="w-full h-full rounded-[0.9rem] bg-white flex items-center justify-center font-bold text-indigo-600 text-lg uppercase italic">
                              {demo.leads.student_name.charAt(0)}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <span className="text-base font-bold text-slate-900 tracking-tight leading-none">{demo.leads.student_name}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest italic">P: {demo.leads.parent_name}</span>
                              <div className="flex gap-2">
                                <a href={`tel:${demo.leads.phone}`} className="text-slate-300 hover:text-blue-600 transition-colors"><Phone size={12} /></a>
                                <a href={`mailto:${demo.leads.email}`} className="text-slate-300 hover:text-blue-600 transition-colors"><Mail size={12} /></a>
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                            <Clock size={14} className="text-blue-500" />
                            {new Date(demo.demo_time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {new Date(demo.demo_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 italic uppercase">
                            {demo.coaches.name.charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-slate-700 tracking-tight">
                            {demo.coaches.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-10 py-7">
                        <div className={cn(
                          "flex items-center gap-2 px-3 py-1.5 rounded-full border w-fit",
                          status.bg, status.color, "border-current/10"
                        )}>
                          <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", status.dot)} />
                          <span className="text-[9px] font-bold uppercase tracking-widest">{demo.status}</span>
                        </div>
                      </td>
                      <td className="px-10 py-7 text-right relative">
                        <div className="flex items-center justify-end gap-3">
                          {/* Surface CTA: Mark as Done */}
                          {demo.status === 'SCHEDULED' && (
                            <button 
                              onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); setActiveMenu(null); }}
                              className="px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-100 transition-colors flex items-center gap-2"
                            >
                              <CheckCircle size={14} />
                              Mark Done
                            </button>
                          )}

                          {/* Surface CTA: Make Student */}
                          {demo.status === 'COMPLETED' && (role === 'Admin' || role === 'Owner') && (
                            <button 
                              onClick={() => { setSelectedDemo(demo); setIsConversionOpen(true); setActiveMenu(null); }}
                              className="px-4 py-2 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-indigo-100 transition-colors flex items-center gap-2"
                            >
                              <TrendingUp size={14} />
                              Convert
                            </button>
                          )}

                          <button 
                            onClick={() => setActiveMenu(activeMenu === demo.id ? null : demo.id)}
                            className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all"
                          >
                            <MoreVertical size={20} />
                          </button>
                        </div>

                        {activeMenu === demo.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                            <div className="absolute right-10 top-16 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                              {demo.demo_link && (
                                <a 
                                  href={demo.demo_link} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors"
                                >
                                  <ExternalLink size={16} />
                                  Class Link
                                </a>
                              )}
                              {demo.status === 'COMPLETED' && (
                                <button 
                                  onClick={() => { setSelectedDemo(demo); setIsFeedbackOpen(true); setActiveMenu(null); }}
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors"
                                >
                                  <MessageSquare size={16} />
                                  See Notes
                                </button>
                              )}
                              <div className="my-2 border-t border-slate-50" />
                              {(role === 'Admin' || role === 'Owner' || role === 'Sales Person') && (
                                <>
                                  <button 
                                    onClick={() => openEdit(demo)}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors"
                                  >
                                    <Edit2 size={16} />
                                    Edit Details
                                  </button>
                                  <button 
                                    onClick={() => handleDelete(demo)}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                                  >
                                    <Trash2 size={16} />
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </>
                        )}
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
