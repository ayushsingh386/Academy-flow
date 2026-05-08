 
import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';

import {
  Plus, Calendar, Clock, User, CheckCircle, XCircle,
  Loader2, X, Video, Users, MoreVertical
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface ExtraSession {
  id: string;
  student_id: string;
  coach_id?: string;
  batch_id?: string;
  scheduled_at: string;
  duration_minutes: number;
  reason: string;
  notes?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  meeting_link?: string;
  students?: { name: string };
  coaches?: { name: string };
  batches?: { name: string };
}

interface Student { id: string; name: string; }
interface Coach   { id: string; name: string; }

const REASON_CONFIG: Record<string, { label: string; color: string; emoji: string }> = {
  MISSED_CLASS:  { label: 'Missed Class',   color: 'bg-red-100 text-red-700',    emoji: '❌' },
  MAKEUP:        { label: 'Makeup Class',   color: 'bg-amber-100 text-amber-700', emoji: '🔁' },
  ADDITIONAL:    { label: 'Extra Practice', color: 'bg-blue-100 text-blue-700',   emoji: '➕' },
  EXAM_PREP:     { label: 'Exam Prep',      color: 'bg-purple-100 text-purple-700', emoji: '📚' },
  OTHER:         { label: 'Other',          color: 'bg-gray-100 text-gray-600',   emoji: '📌' },
};

const STATUS_CONFIG: Record<'SCHEDULED' | 'COMPLETED' | 'CANCELLED', { label: string; badge: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = {
  SCHEDULED:  { label: 'Scheduled',  badge: 'bg-blue-100 text-blue-700',    icon: Clock },
  COMPLETED:  { label: 'Completed',  badge: 'bg-green-100 text-green-700',  icon: CheckCircle },
  CANCELLED:  { label: 'Cancelled',  badge: 'bg-red-100 text-red-500',      icon: XCircle },
};

// ── 3-Step Wizard Modal (matching reference images) ─────────────────────────
type WizardStep = 'student' | 'schedule' | 'details';

const ScheduleModal: React.FC<{
  isOpen: boolean; onClose: () => void; onSuccess: () => void;
  editSession?: ExtraSession | null;
}> = ({ isOpen, onClose, onSuccess, editSession }) => {
  const [step, setStep] = useState<WizardStep>('student');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [search, setSearch] = useState('');

  // Form values
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [duration, setDuration] = useState(60);
  const [selectedCoach, setSelectedCoach] = useState('');
  const [reason, setReason] = useState('MAKEUP');
  const [notes, setNotes] = useState('');
  const [meetingLink, setMeetingLink] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchWithAuth('/students').then(d => setStudents(d || [])).catch(e => console.error('[ExtraSessions] Students fetch error:', e));
      fetchWithAuth('/coaches').then(d => setCoaches(d || [])).catch(e => console.error('[ExtraSessions] Coaches fetch error:', e));

      if (editSession) {
        setStep('schedule');
        setSelectedStudent(editSession.students ? { id: editSession.student_id, name: editSession.students.name } : null);
        setScheduledAt(editSession.scheduled_at.slice(0, 16));
        setDuration(editSession.duration_minutes);
        setSelectedCoach(editSession.coach_id || '');
        setReason(editSession.reason);
        setNotes(editSession.notes || '');
        setMeetingLink(editSession.meeting_link || '');
      } else {
        setStep('student');
        setSelectedStudent(null);
        setScheduledAt('');
        setDuration(60);
        setSelectedCoach('');
        setReason('MAKEUP');
        setNotes('');
        setMeetingLink('');
      }
    }
  }, [isOpen, editSession]);

  if (!isOpen) return null;

  const STEPS: { id: WizardStep; label: string; desc: string }[] = [
    { id: 'student',  label: 'Student',  desc: 'Select the student' },
    { id: 'schedule', label: 'Schedule', desc: 'Pick date & time' },
    { id: 'details',  label: 'Details',  desc: 'Session details' },
  ];

  const stepIndex = STEPS.findIndex(s => s.id === step);

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!selectedStudent || !scheduledAt) {
      toast('Student and schedule time are required', 'error');
      return;
    }
    setLoading(true);
    
    try {
      if (editSession) {
        await fetchWithAuth(`/extra-sessions/${editSession.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            student_id: selectedStudent.id,
            coach_id: selectedCoach || undefined,
            scheduled_at: new Date(scheduledAt).toISOString(),
            duration_minutes: duration,
            reason, notes, meeting_link: meetingLink || undefined
          })
        });
      } else {
        await fetchWithAuth('/extra-sessions', {
          method: 'POST',
          body: JSON.stringify({
            student_id: selectedStudent.id,
            coach_id: selectedCoach || undefined,
            scheduled_at: new Date(scheduledAt).toISOString(),
            duration_minutes: duration,
            reason, notes, meeting_link: meetingLink || undefined
          })
        });
      }
      onSuccess();
      onClose();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-0 sm:p-4">
      <div className="modal-sheet bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-250">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">Schedule Extra Session</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl text-gray-400"><X size={18} /></button>
        </div>

        {/* Step indicator (matches reference image style) */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50 bg-gray-50/50">
          {STEPS.map((s, i) => (
            <React.Fragment key={s.id}>
              <div className="flex flex-col items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                  i < stepIndex ? 'bg-blue-600 text-white' :
                  i === stepIndex ? 'bg-blue-600 text-white ring-4 ring-blue-100' :
                  'bg-gray-200 text-gray-500'
                }`}>
                  {i < stepIndex ? <CheckCircle size={16} /> : i + 1}
                </div>
                <span className={`text-[9px] font-bold uppercase tracking-wider ${i === stepIndex ? 'text-blue-600' : 'text-gray-400'}`}>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 ${i < stepIndex ? 'bg-blue-600' : 'bg-gray-200'}`} />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Step content */}
        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4 custom-scrollbar" data-lenis-prevent>
          

          {/* Step 1 — Select Student */}
          {step === 'student' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Select Student</p>
              <div className="relative">
                <input type="text" placeholder="Search students..."
                  className="w-full pl-9 pr-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-400"
                  value={search} onChange={e => setSearch(e.target.value)}
                />
                <Users size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto" data-lenis-prevent>
                {filteredStudents.map(s => (
                  <button key={s.id} onClick={() => setSelectedStudent(s)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-xl border-2 text-left transition-all ${
                      selectedStudent?.id === s.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-100 hover:border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div>
                      <p className={`font-bold text-sm ${selectedStudent?.id === s.id ? 'text-blue-700' : 'text-gray-900'}`}>{s.name}</p>
                    </div>
                    {selectedStudent?.id === s.id && <CheckCircle size={16} className="text-blue-600 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2 — Schedule */}
          {step === 'schedule' && (
            <div className="space-y-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                Scheduling for: <span className="text-blue-600">{selectedStudent?.name}</span>
              </p>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Date & Time *</label>
                <input type="datetime-local"
                  min={new Date().toISOString().slice(0, 16)}
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-blue-400"
                  value={scheduledAt} onChange={e => setScheduledAt(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Duration</label>
                <div className="grid grid-cols-3 gap-2">
                  {[30, 60, 90].map(d => (
                    <button key={d} onClick={() => setDuration(d)}
                      className={`py-3 rounded-xl text-sm font-bold border-2 transition-all ${
                        duration === d ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 text-gray-600 hover:border-blue-300'
                      }`}
                    >
                      {d} min
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Assign Coach</label>
                <select value={selectedCoach} onChange={e => setSelectedCoach(e.target.value)}
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none appearance-none">
                  <option value="">— No specific coach —</option>
                  {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Quick date shortcuts */}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Quick Select</label>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 7].map(days => {
                    const d = addDays(new Date(), days);
                    return (
                      <button key={days}
                        onClick={() => setScheduledAt(format(d, "yyyy-MM-dd'T'10:00"))}
                        className="px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 transition-colors border border-blue-100"
                      >
                        {days === 1 ? 'Tomorrow' : `+${days} days`} ({format(d, 'EEE d')})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 — Details */}
          {step === 'details' && (
            <div className="space-y-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Session Details</p>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Reason</label>
                <div className="grid grid-cols-1 gap-2">
                  {Object.entries(REASON_CONFIG).map(([key, cfg]) => (
                    <button key={key} onClick={() => setReason(key)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${
                        reason === key ? cfg.color + ' border-current font-bold' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <span>{cfg.emoji}</span>
                      <span className="text-sm font-bold">{cfg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Meeting Link (optional)</label>
                <div className="relative">
                  <Video size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="url" placeholder="https://meet.google.com/..."
                    className="w-full pl-9 pr-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-400"
                    value={meetingLink} onChange={e => setMeetingLink(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Notes</label>
                <textarea rows={2} placeholder="Additional notes..."
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none outline-none"
                  value={notes} onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-5 pb-5 pt-3 flex gap-3 border-t border-gray-100">
          <button
            onClick={() => {
              if (step === 'student') { onClose(); }
              else if (step === 'schedule') setStep('student');
              else setStep('schedule');
            }}
            className="flex-1 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50"
          >
            {step === 'student' ? 'Cancel' : '← Back'}
          </button>
          <button
            onClick={() => {
              if (step === 'student') {
                if (!selectedStudent) { toast('Please select a student', 'error'); return; }
                 setStep('schedule');
              } else if (step === 'schedule') {
                if (!scheduledAt) { toast('Please pick a date & time', 'error'); return; }
                 setStep('details');
              } else {
                handleSubmit();
              }
            }}
            disabled={loading}
            className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            {step === 'details' ? (loading ? 'Scheduling...' : 'Confirm') : 'Next →'}
          </button>
        </div>
      </div>
    </div>
  );
};

const ExtraSessionsPage: React.FC = () => {
  const [sessions, setSessions] = useState<ExtraSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [editSession, setEditSession] = useState<ExtraSession | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ExtraSession['status']>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchWithAuth('/extra-sessions');
      setSessions(data || []);
    } catch { setSessions([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: string, status: ExtraSession['status']) => {
    try {
      await fetchWithAuth(`/extra-sessions/${id}`, {
        method: 'PATCH', body: JSON.stringify({ status })
      });
      load();
    } catch (err: unknown) {
      console.error('[ExtraSessions] Update status failed:', err);
    }
  };

  const deleteSession = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this session?')) return;
    try {
      await fetchWithAuth(`/extra-sessions/${id}`, { method: 'DELETE' });
      load();
    } catch (err: any) {
      alert(err.message || 'Failed to delete session');
    }
  };

  const openScheduleModal = (session?: ExtraSession) => {
    setEditSession(session || null);
    setIsScheduleOpen(true);
  };

  const filtered = statusFilter === 'all' ? sessions : sessions.filter(s => s.status === statusFilter);

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Calendar className="text-blue-600" size={24} />
            Extra Sessions
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">Makeup and additional practice sessions</p>
        </div>
        <button onClick={() => openScheduleModal()}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group relative overflow-hidden">
          <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
          Schedule Session
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',     value: sessions.length, color: 'text-slate-900', bg: 'bg-slate-50' },
          { label: 'Upcoming',  value: sessions.filter(s => s.status === 'SCHEDULED').length, color: 'text-blue-700', bg: 'bg-blue-50' },
          { label: 'Completed', value: sessions.filter(s => s.status === 'COMPLETED').length, color: 'text-green-700', bg: 'bg-green-50' },
          { label: 'Cancelled', value: sessions.filter(s => s.status === 'CANCELLED').length, color: 'text-red-700', bg: 'bg-red-50' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-2xl p-4`}>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {(['all', 'SCHEDULED', 'COMPLETED', 'CANCELLED'] as const).map(f => (
          <button key={f} onClick={() => setStatusFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
              statusFilter === f ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300'
            }`}>
            {f === 'all' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 size={28} className="animate-spin text-blue-600" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Calendar size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-bold">No extra sessions found</p>
          <p className="text-sm mt-1">Use the button above to schedule a makeup or extra class</p>
        </div>
      ) : (
        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/40 overflow-hidden relative">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Student & Reason</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scheduled Time</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Coach / Details</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map((session) => {
                const reasonCfg = REASON_CONFIG[session.reason] || REASON_CONFIG.OTHER;
                const statusCfg = STATUS_CONFIG[session.status];
                
                return (
                  <tr key={session.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-4">
                        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 bg-slate-50 text-slate-400')}>
                          <User size={18} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900 tracking-tight">{session.students?.name || 'Unknown Student'}</span>
                          <span className={cn('text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full inline-block mt-0.5', reasonCfg.color)}>
                            {reasonCfg.emoji} {reasonCfg.label}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                          <Calendar size={12} className="text-blue-500" />
                          {format(new Date(session.scheduled_at), 'EEE, dd MMM yyyy')}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          <Clock size={12} />
                          {format(new Date(session.scheduled_at), 'h:mm a')} ({session.duration_minutes}m)
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-1">
                        {session.coaches?.name && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                            <span className="text-[10px] text-slate-400">Coach:</span> {session.coaches.name}
                          </div>
                        )}
                        {session.meeting_link && (
                          <a href={session.meeting_link} target="_blank" rel="noreferrer"
                            className="flex items-center gap-2 text-[10px] font-bold text-blue-600 uppercase tracking-widest hover:underline">
                            <Video size={12} /> Join Meeting
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <span className={cn('px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border', statusCfg.badge)}>
                        {statusCfg.label}
                      </span>
                    </td>
                    <td className="px-10 py-6 text-right relative">
                      <div className="flex items-center justify-end gap-3">
                        {session.status === 'SCHEDULED' && (
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => updateStatus(session.id, 'COMPLETED')}
                              className="px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-100 transition-colors flex items-center gap-2"
                            >
                              <CheckCircle size={14} />
                              Complete
                            </button>
                            <button 
                              onClick={() => updateStatus(session.id, 'CANCELLED')}
                              className="px-4 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-rose-100 transition-colors flex items-center gap-2"
                            >
                              <XCircle size={14} />
                              Cancel
                            </button>
                          </div>
                        )}

                        <button 
                          onClick={() => setExpandedId(expandedId === session.id ? null : session.id)}
                          className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all"
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>

                      {expandedId === session.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setExpandedId(null)} />
                          <div className="absolute right-10 top-16 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                            {session.status === 'SCHEDULED' && (
                              <>
                                <button onClick={() => { updateStatus(session.id, 'COMPLETED'); setExpandedId(null); }}
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors">
                                  <CheckCircle size={16} />
                                  Mark Completed
                                </button>
                                <button onClick={() => { updateStatus(session.id, 'CANCELLED'); setExpandedId(null); }}
                                  className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors">
                                  <XCircle size={16} />
                                  Cancel Session
                                </button>
                              </>
                            )}
                            <button onClick={() => { 
                                setExpandedId(null); 
                                alert(session.notes || 'No notes available for this session.');
                              }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors">
                              <Plus size={16} />
                              View Notes
                            </button>
                            <div className="h-px bg-slate-100 my-1" />
                            {session.status === 'SCHEDULED' && (
                              <button onClick={() => { openScheduleModal(session); setExpandedId(null); }}
                                className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                <Calendar size={16} />
                                Edit / Reschedule
                              </button>
                            )}
                            <button onClick={() => { deleteSession(session.id); setExpandedId(null); }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-red-600 hover:bg-red-50 flex items-center gap-3 transition-colors">
                              <X size={16} />
                              Delete Session
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      <ScheduleModal isOpen={isScheduleOpen} onClose={() => setIsScheduleOpen(false)} onSuccess={load} editSession={editSession} />
    </div>
  );
};

export default ExtraSessionsPage;
