import React, { useState, useEffect, useCallback } from 'react';
import { useLeads } from '../hooks/useLeads';
import { X, PhoneCall, CalendarPlus, Edit3, User, Mail, Plus, Users, MessageSquare, XCircle, Clock, AlertTriangle, AlertCircle, CheckCircle, Loader2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { STAGES, type Lead } from '../types';
import { fetchWithAuth } from '../lib/api';
import { getWhatsAppLink } from '../lib/utils';
import SalesCallModal from './SalesCallModal';
import FollowUpSchedulerModal from './FollowUpSchedulerModal';
import ScheduleDemoModal from './ScheduleDemoModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  isPage?: boolean;
}

type ActiveAction = null | 'demo' | 'lost' | 'whatsapp';

const LeadProfileModal: React.FC<Props> = ({ isOpen, onClose, leadId, isPage }) => {
  const { leads, updateLeadStage, addNote, logCall, refreshLeads } = useLeads();
  const [localLead, setLocalLead] = useState<Lead | null>(null);

  const [newNote, setNewNote] = useState('');
  const [callDetails, setCallDetails] = useState('');

  const [activeAction, setActiveAction] = useState<ActiveAction>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [demoCoachId, setDemoCoachId] = useState('');
  const [demoTime, setDemoTime] = useState('');
  const [demoLink, setDemoLink] = useState('');
  const [demoNotes, setDemoNotes] = useState('');
  const [coachesList, setCoachesList] = useState<any[]>([]);

  const [lostReason, setLostReason] = useState('');
  const [waMessage, setWaMessage] = useState('');

  const [linkedDemo, setLinkedDemo] = useState<any | null>(null);
  const [linkedCoach, setLinkedCoach] = useState<any | null>(null);
  const [linkedBatch, setLinkedBatch] = useState<any | null>(null);
  const [linkedLoading, setLinkedLoading] = useState(false);
  const [conflictReason, setConflictReason] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [availableCoaches, setAvailableCoaches] = useState<any[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [isScoring, setIsScoring] = useState(false);


  // New modal states
  const [isSalesCallOpen, setIsSalesCallOpen] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const [isScheduleDemoOpen, setIsScheduleDemoOpen] = useState(false);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'note' | 'call'>('note');

  const fetchActivities = useCallback(async () => {
    if (!leadId) return;
    try {
      const activities = await fetchWithAuth(`/activities/${leadId}`);
      setLocalLead(prev => prev ? {
        ...prev,
        interactions: (activities || []).map((a: any) => ({
          id: a.id,
          type: a.activity_type === 'NOTE' ? 'Note'
            : a.activity_type === 'CALL' ? 'Call'
            : a.activity_type === 'WHATSAPP_SENT' ? 'WhatsApp'
            : a.activity_type === 'CALLBACK_SCHEDULED' ? 'Callback'
            : (a.activity_type === 'STAGE_CHANGE' || a.activity_type === 'STAGE_CHANGED') ? 'Status Change'
            : 'Activity',
          details: a.content,
          timestamp: a.created_at
        }))
      } : null);
    } catch (err) {
      console.error('Failed to fetch timeline:', err);
    }
  }, [leadId]);

  const fetchFollowUps = useCallback(async () => {
    if (!leadId) return;
    try {
      const data = await fetchWithAuth(`/follow-ups?lead_id=${leadId}`);
      setFollowUps(data || []);
    } catch { setFollowUps([]); }
  }, [leadId]);

  useEffect(() => {
    if (isOpen && leadId) {
      const currentLead = leads.find(l => l.id === leadId);
      if (currentLead) {
        setLocalLead(currentLead);
        setActiveAction(null);
        setActionMessage(null);
        setLinkedDemo(null);
        setLinkedCoach(null);
        setLinkedBatch(null);

        fetchActivities();
        fetchFollowUps();

        setLinkedLoading(true);
        Promise.all([
          fetchWithAuth(`/demos?lead_id=${leadId}`).catch(() => []),
          fetchWithAuth(`/students?lead_id=${leadId}`).catch(() => []),
        ]).then(([demos, students]) => {
          const latestDemo = (demos || []).sort((a: any, b: any) =>
            new Date(b.demo_time).getTime() - new Date(a.demo_time).getTime()
          )[0] || null;
          setLinkedDemo(latestDemo);

          const student = (students || [])[0] || null;
          fetchWithAuth(`/coaches`).then((coaches: any[]) => {
            setCoachesList(coaches || []);
            if (student?.coach_id) {
              setLinkedCoach(coaches?.find((c: any) => c.id === student.coach_id) || null);
            }
          }).catch(() => {});
          
          if (student?.batch_id) {
            fetchWithAuth(`/batches/${student.batch_id}`).catch(() => null).then(setLinkedBatch);
          }
        }).finally(() => setLinkedLoading(false));
      }
    }
  }, [isOpen, leadId, leads, fetchActivities, fetchFollowUps]);

  useEffect(() => {
    if (activeAction === 'demo') {
      // Logic for fetching demos if needed later
    }
  }, [activeAction]);

  // selectedCoach removed as it was unused
  
  useEffect(() => {
    if (demoCoachId && demoTime && activeAction === 'demo') {
      const checkConflict = async () => {
        setIsValidating(true);
        setConflictReason(null);
        setAvailableCoaches([]);
        try {
          const res = await fetchWithAuth(`/coaches/${demoCoachId}/availability-check?time=${demoTime}`);
          if (!res.available) {
            setConflictReason(res.reason);
            // Fetch both suggestions and alternative coaches in parallel
            const [suggs, avails] = await Promise.all([
              fetchWithAuth(`/coaches/${demoCoachId}/suggestions`).catch(() => []),
              fetchWithAuth(`/coaches/available-at-time?time=${demoTime}`).catch(() => [])
            ]);
            setSuggestions(suggs || []);
            // Filter out current coach from alternative list just in case
            setAvailableCoaches((avails || []).filter((c: any) => c.id !== demoCoachId));
          } else {
            setSuggestions([]);
            setAvailableCoaches([]);
          }
        } catch (err) {
          console.error('Conflict check failed:', err);
        } finally {
          setIsValidating(false);
        }
      };
      checkConflict();
    } else {
      setConflictReason(null);
      setSuggestions([]);
      setAvailableCoaches([]);
    }
  }, [demoCoachId, demoTime, activeAction]);

  if (!isOpen || !localLead) return null;

  const lead = localLead;
  const currentStageInfo = STAGES.find(s => s.id === lead.stage);

  const showSuccess = (text: string) => {
    setActionMessage({ type: 'success', text });
    setTimeout(() => setActionMessage(null), 4000);
  };
  const showError = (text: string) => {
    setActionMessage({ type: 'error', text });
    setTimeout(() => setActionMessage(null), 5000);
  };



  // ─── Action Handlers ───

  const handleScheduleDemo = async () => {
    if (!demoTime || !demoCoachId) return;

    if (conflictReason) {
      showError(conflictReason);
      return;
    }

    setActionLoading(true);
    try {
      await fetchWithAuth(`/demos`, {
        method: 'POST',
        body: JSON.stringify({
          lead_id: lead.id,
          coach_id: demoCoachId,
          demo_time: demoTime,
          demo_link: demoLink,
          notes: demoNotes
        })
      });
      // Optionally update lead stage to Demo Scheduling
      await updateLeadStage(lead.id, 'Demo Scheduling');
      setActiveAction(null);
      setDemoTime(''); setDemoCoachId(''); setDemoLink(''); setDemoNotes('');
      await refreshLeads();
      await fetchActivities();
      showSuccess('Demo scheduled successfully!');
    } catch (err: any) {
      showError(err.message || 'Failed to schedule demo.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkLost = async () => {
    setActionLoading(true);
    try {
      await updateLeadStage(lead.id, 'Not Interested (Lost)');
      if (lostReason) await addNote(lead.id, `Marked lost: ${lostReason}`);
      setActiveAction(null);
      setLostReason('');
      await refreshLeads();
      showSuccess('Lead marked as Lost.');
    } catch (err: any) {
      showError(err.message || 'Failed to mark lost.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!waMessage.trim()) return;
    
    // Open WhatsApp deep link (Free manual way)
    window.open(getWhatsAppLink(lead.phone, waMessage), '_blank');
    
    setActionLoading(true);
    try {
      // Log the activity in CRM so history is preserved
      await addNote(lead.id, `[WhatsApp Link Opened] ${waMessage}`);
      
      setActiveAction(null);
      setWaMessage('');
      await refreshLeads();
      await fetchActivities();
      showSuccess('WhatsApp link opened!');
    } catch (err: any) {
      showError(err.message || 'Failed to log WhatsApp activity.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDraftAiFollowup = async () => {
    setIsScoring(true);
    try {
      const res = await fetchWithAuth('/ai/draft-followup', {
        method: 'POST',
        body: JSON.stringify({ lead_id: lead.id, channel: 'whatsapp' })
      });
      setWaMessage(res.message);
      showSuccess('AI Follow-up drafted!');
    } catch (err: any) {
      showError(err.message || 'AI Drafting failed.');
    } finally {
      setIsScoring(false);
    }
  };

  const handleAddNote = async () => {
    if (newNote.trim()) {
      await addNote(lead.id, newNote.trim());
      setNewNote('');
      await fetchActivities();
    }
  };

  const handleLogCall = async () => {
    if (callDetails.trim()) {
      await logCall(lead.id, callDetails.trim());
      setCallDetails('');
      await fetchActivities();
    }
  };

  // ─── Sub-panel renders ───

  const renderDemoPanel = () => (
    <div className="mt-3 p-4 bg-blue-50 rounded-2xl border border-blue-100 space-y-3 animate-in slide-in-from-top-2 duration-200">
      <p className="text-xs font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5"><CalendarPlus size={12} /> Schedule Demo</p>
      
      {isValidating && (
        <div className="p-2.5 bg-blue-50/50 border border-blue-100 rounded-xl flex items-center gap-2 text-blue-600 text-[10px] font-bold">
          <Loader2 size={12} className="animate-spin" /> Validating coach availability...
        </div>
      )}

      {conflictReason && (
        <div className="space-y-2">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
            <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={14} />
            <div className="flex-1">
              <p className="text-[10px] font-bold text-amber-900 uppercase tracking-tight">Scheduling Conflict</p>
              <p className="text-[10px] text-amber-700 font-bold leading-tight">
                {conflictReason}
              </p>
            </div>
          </div>
          
          {suggestions.length > 0 && (
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
              <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-2 flex items-center gap-1">
                <CheckCircle size={10} /> Smart Suggestions
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      const d = new Date(s);
                      const localVal = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                      setDemoTime(localVal);
                    }}
                    className="text-[10px] font-bold text-indigo-600 bg-white border border-indigo-200 py-1.5 px-3 rounded-lg hover:bg-indigo-600 hover:text-white transition-all text-left flex justify-between items-center"
                  >
                    {format(new Date(s), 'eeee, MMM d @ h:mm a')}
                    <span className="text-[8px] uppercase opacity-70">Use this slot →</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {availableCoaches.length > 0 && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
              <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Users size={12} className="text-emerald-600" /> Alternative Available Coaches
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {availableCoaches.map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => setDemoCoachId(c.id)}
                    className="text-[10px] font-bold text-emerald-600 bg-white border border-emerald-200 py-1.5 px-3 rounded-lg hover:bg-emerald-600 hover:text-white transition-all text-left flex justify-between items-center"
                  >
                    {c.name}
                    <span className="text-[8px] uppercase opacity-70">Assign →</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <select
        className="w-full text-sm p-2.5 border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white font-medium"
        value={demoCoachId}
        onChange={e => setDemoCoachId(e.target.value)}
      >
        <option value="">Select Coach *</option>
        {coachesList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>

      <input
        type="datetime-local"
        className="w-full text-sm p-2.5 border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white font-medium"
        value={demoTime}
        min={new Date().toISOString().slice(0, 16)}
        onChange={e => setDemoTime(e.target.value)}
      />

      <input
        type="url"
        placeholder="Demo Link (optional)"
        className="w-full text-sm p-2.5 border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white font-medium"
        value={demoLink}
        onChange={e => setDemoLink(e.target.value)}
      />

      <textarea
        placeholder="Notes (optional)..."
        className="w-full text-sm p-2.5 border border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white resize-none"
        rows={2}
        value={demoNotes}
        onChange={e => setDemoNotes(e.target.value)}
      />
      {demoCoachId && (() => {
        const selectedCoach = coachesList.find(c => c.id === demoCoachId);
        if (selectedCoach && selectedCoach.calendly_link) {
          const prefilledUrl = `${selectedCoach.calendly_link}?name=${encodeURIComponent(lead.parentName)}&email=${encodeURIComponent(lead.email || '')}&a1=${encodeURIComponent(lead.phone)}`;
          return (
            <a
              href={prefilledUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-center text-xs font-bold uppercase tracking-wider block shadow-md flex items-center justify-center gap-2"
            >
              📅 Schedule via Calendly
            </a>
          );
        }
        return null;
      })()}

      <div className="flex gap-2">
        <button onClick={() => setActiveAction(null)} className="flex-1 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-xl transition-colors">Cancel</button>
        <button
          onClick={handleScheduleDemo}
          disabled={actionLoading || !demoTime || !demoCoachId || !!conflictReason || isValidating}
          className={`flex-1 py-2 text-sm font-bold text-white rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 ${
            conflictReason 
              ? 'bg-gray-400 cursor-not-allowed' 
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
          title={conflictReason || ''}
        >
          {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
          {conflictReason ? 'Slot Blocked' : 'Schedule'}
        </button>
      </div>
    </div>
  );

  const renderLostPanel = () => (
    <div className="mt-3 p-4 bg-red-50 rounded-2xl border border-red-100 space-y-3 animate-in slide-in-from-top-2 duration-200">
      <p className="text-xs font-bold text-red-700 uppercase tracking-wider flex items-center gap-1.5"><AlertTriangle size={12} /> Mark as Lost</p>
      <p className="text-xs text-red-600">This will move the lead to the LOST stage. This action can be reversed by updating the stage.</p>
      <textarea
        placeholder="Reason for loss (optional)..."
        className="w-full text-sm p-2.5 border border-red-200 rounded-xl focus:ring-2 focus:ring-red-400 bg-white resize-none"
        rows={2}
        value={lostReason}
        onChange={e => setLostReason(e.target.value)}
      />
      <div className="flex gap-2">
        <button onClick={() => setActiveAction(null)} className="flex-1 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-xl transition-colors">Cancel</button>
        <button
          onClick={handleMarkLost}
          disabled={actionLoading}
          className="flex-1 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
        >
          {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
          Mark Lost
        </button>
      </div>
    </div>
  );

  const renderWhatsAppPanel = () => (
    <div className="mt-3 p-4 bg-emerald-50 rounded-2xl border border-emerald-100 space-y-3 animate-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5"><MessageSquare size={12} /> Send WhatsApp</p>
        <button 
          onClick={handleDraftAiFollowup}
          disabled={isScoring}
          className="text-[9px] font-black uppercase tracking-widest px-2 py-1 bg-white text-emerald-600 rounded-lg border border-emerald-100 hover:bg-emerald-100 transition-all flex items-center gap-1 disabled:opacity-50"
        >
          <Sparkles size={10} className={isScoring ? "animate-spin" : ""} />
          {isScoring ? 'Drafting...' : 'AI Draft'}
        </button>
      </div>
      <textarea
        placeholder="Type your message..."
        className="w-full text-sm p-2.5 border border-emerald-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white resize-none"
        rows={4}
        value={waMessage}
        onChange={e => setWaMessage(e.target.value)}
      />
      <div className="flex gap-2">
        <button onClick={() => setActiveAction(null)} className="flex-1 py-2 text-sm font-medium text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-xl transition-colors">Cancel</button>
        <button
          onClick={handleSendWhatsApp}
          disabled={actionLoading || !waMessage.trim()}
          className="flex-1 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
        >
          {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <MessageSquare size={14} />}
          Open WhatsApp
        </button>
      </div>
    </div>
  );

  const containerClass = isPage
    ? "w-full max-w-4xl bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden mx-auto my-4 flex flex-col"
    : "w-full lg:max-w-md h-full bg-white shadow-2xl flex flex-col border-l border-gray-200 transition-transform duration-300 ease-out modal-sheet";

  const modalContent = (
    <>
      <div
        className={containerClass}
        onClick={(e) => e.stopPropagation()}
        {...(!isPage ? { 'data-lenis-prevent': true } : {})}
      >
      {/* Header */}
      <div className="shrink-0 bg-white/90 backdrop-blur border-b border-gray-100 z-10 px-6 py-4 flex justify-between items-start">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{lead.studentName}</h2>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-gray-500 font-medium text-sm">Parent: {lead.parentName}</p>
            {(lead.student_age || lead.student_level) && (
              <>
                <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                <div className="flex items-center gap-2">
                  {lead.student_age && (
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold uppercase tracking-tight rounded-md border border-blue-100">
                      Age: {lead.student_age}
                    </span>
                  )}
                  {lead.student_level && (
                    <span className="px-2 py-0.5 bg-purple-50 text-purple-700 text-[10px] font-bold uppercase tracking-tight rounded-md border border-purple-100">
                      {lead.student_level}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600">
          <X size={20} />
        </button>
      </div>


        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8 pb-32 lg:pb-12">


          {/* Toast */}
          {actionMessage && (
            <div className={`p-3 rounded-xl text-sm font-medium flex items-center gap-2 animate-in slide-in-from-top-2 duration-200 ${
              actionMessage.type === 'success' ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' : 'bg-red-50 border border-red-100 text-red-800'
            }`}>
              {actionMessage.type === 'success' ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
              {actionMessage.text}
            </div>
          )}

          {/* Pipeline Stage */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">Pipeline Stage</h3>
              <select
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border-0 focus:ring-2 focus:ring-blue-500 ${currentStageInfo?.color}`}
                value={lead.stage}
                onChange={(e) => updateLeadStage(lead.id, e.target.value as any)}
              >
                {STAGES.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </div>

            {/* 4-col action grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  if (linkedDemo) {
                    setIsScheduleDemoOpen(true);
                  } else {
                    setActiveAction(activeAction === 'demo' ? null : 'demo');
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all text-xs font-bold ${
                  activeAction === 'demo'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200'
                    : 'bg-white text-blue-600 border-blue-100 hover:bg-blue-50'
                }`}
              >
                <CalendarPlus size={16} />
                {linkedDemo ? 'Reschedule Demo' : 'Demo Schedule'}
              </button>
              <button
                onClick={() => setActiveAction(activeAction === 'whatsapp' ? null : 'whatsapp')}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all text-xs font-bold ${
                  activeAction === 'whatsapp'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-200'
                    : 'bg-white text-emerald-600 border-emerald-100 hover:bg-emerald-50'
                }`}
              >
                <MessageSquare size={16} />
                WhatsApp
              </button>
              <button
                onClick={() => setIsSalesCallOpen(true)}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all text-xs font-bold bg-white text-indigo-600 border-indigo-100 hover:bg-indigo-50"
              >
                <PhoneCall size={16} />
                Log Call
              </button>
              <button
                onClick={() => setActiveAction(activeAction === 'lost' ? null : 'lost')}
                className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border transition-all text-xs font-bold ${
                  activeAction === 'lost'
                    ? 'bg-red-600 text-white border-red-600 shadow-lg shadow-red-200'
                    : 'bg-white text-red-500 border-red-100 hover:bg-red-50'
                }`}
              >
                <XCircle size={16} />
                Mark Lost
              </button>
            </div>

            {activeAction === 'demo' && renderDemoPanel()}
            {activeAction === 'lost' && renderLostPanel()}
            {activeAction === 'whatsapp' && renderWhatsAppPanel()}

            {/* Student Profile (Age & Level) */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="bg-gray-50 border border-gray-100 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Student Age</p>
                <p className="text-sm font-bold text-gray-900">{lead.student_age ? `${lead.student_age} Years` : 'Not specified'}</p>
              </div>
              <div className="bg-gray-50 border border-gray-100 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Chess Level</p>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.4)]"></div>
                  <p className="text-sm font-bold text-gray-900">{lead.student_level || 'Beginner'}</p>
                </div>
              </div>
            </div>

            {/* Follow-up quick button */}
            {followUps.filter(f => f.status === 'pending').length > 0 && (
              <button
                onClick={() => setIsFollowUpOpen(true)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl border border-amber-100 bg-amber-50 hover:bg-amber-100 transition-all text-xs font-bold text-amber-700 mt-2"
              >
                <span className="flex items-center gap-2">
                  <Clock size={13} />
                  {followUps.filter(f => f.status === 'pending').length} pending follow-up(s)
                </span>
                <span className="text-[9px] uppercase tracking-wider">View →</span>
              </button>
            )}
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 border-b border-gray-100 pb-2">Contact Details</h3>
            <div className="space-y-3">
              <div className="flex items-center text-sm">
                <PhoneCall size={16} className="text-gray-400 mr-3" />
                <a href={`tel:${lead.phone}`} className="text-blue-600 hover:underline">{lead.phone}</a>
              </div>
              {lead.email && (
                <div className="flex items-center text-sm">
                  <Mail size={16} className="text-gray-400 mr-3" />
                  <a href={`mailto:${lead.email}`} className="text-blue-600 hover:underline">{lead.email}</a>
                </div>
              )}
              <div className="flex items-center text-sm">
                <User size={16} className="text-gray-400 mr-3" />
                <span className="text-gray-600">Source: <strong className="font-semibold">{lead.source}</strong></span>
              </div>
              {lead.nextFollowUpAt && (
                <div className="flex items-center text-sm">
                  <Clock size={16} className="text-gray-400 mr-3" />
                  <span className="text-gray-600">Follow-up: <strong className="font-semibold text-blue-600">{format(new Date(lead.nextFollowUpAt), 'MMM d, h:mm a')}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* ── Linked Records: Demo / Coach / Batch ── */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 border-b border-gray-100 pb-2 flex items-center gap-2">
              <Users size={14} className="text-blue-500" /> Linked Records
            </h3>
            {linkedLoading ? (
              <div className="flex items-center gap-2 text-gray-400 text-sm py-2">
                <Loader2 size={14} className="animate-spin" /> Loading linked data...
              </div>
            ) : (
              <div className="space-y-2">
                {/* Demo */}
                <div className={`flex items-start gap-3 p-3 rounded-xl border ${linkedDemo ? 'bg-blue-50/50 border-blue-100' : 'bg-gray-50 border-gray-100'}`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${linkedDemo ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                    <CalendarPlus size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Demo Session</p>
                    {linkedDemo ? (
                      <>
                        <p className="text-sm font-bold text-gray-900">
                          {new Date(linkedDemo.demo_time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="text-xs text-gray-500">Coach: <strong>{linkedDemo.coaches?.name || '—'}</strong></p>
                        <span className={`inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          linkedDemo.status === 'SCHEDULED' ? 'bg-blue-100 text-blue-700' :
                          linkedDemo.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                          'bg-gray-100 text-gray-500'
                        }`}>{linkedDemo.status}</span>
                        {linkedDemo.demo_link && (
                          <a href={linkedDemo.demo_link} target="_blank" rel="noreferrer" className="block text-xs text-blue-600 hover:underline mt-1 truncate">🔗 Join Meeting</a>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-gray-400 italic">No demo scheduled</p>
                    )}
                  </div>
                </div>

                {/* Coach */}
                <div className={`flex items-start gap-3 p-3 rounded-xl border ${linkedCoach ? 'bg-purple-50/50 border-purple-100' : 'bg-gray-50 border-gray-100'}`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${linkedCoach ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                    <User size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Assigned Coach</p>
                    {linkedCoach ? (
                      <>
                        <p className="text-sm font-bold text-gray-900">{linkedCoach.name}</p>
                        {linkedCoach.email && <p className="text-xs text-gray-500">{linkedCoach.email}</p>}
                        {linkedCoach.phone && <p className="text-xs text-gray-500">{linkedCoach.phone}</p>}
                      </>
                    ) : (
                      <p className="text-sm text-gray-400 italic">Not assigned yet</p>
                    )}
                  </div>
                </div>

                {/* Batch */}
                <div className={`flex items-start gap-3 p-3 rounded-xl border ${linkedBatch ? 'bg-emerald-50/50 border-emerald-100' : 'bg-gray-50 border-gray-100'}`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${linkedBatch ? 'bg-emerald-600 text-white' : 'bg-gray-200 text-gray-400'}`}>
                    <Users size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Enrolled Batch</p>
                    {linkedBatch ? (
                      <>
                        <p className="text-sm font-bold text-gray-900">{linkedBatch.name}</p>
                        <p className="text-xs text-gray-500">{linkedBatch.level} • {linkedBatch.time_slot || 'TBD'}</p>
                      </>
                    ) : (
                      <p className="text-sm text-gray-400 italic">Not enrolled in a batch</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Add Note / Log Call */}
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900 flex items-center">
                <Edit3 size={14} className="mr-2" /> Add Activity or Note
              </h3>
              <div className="flex bg-gray-200/60 p-0.5 rounded-lg text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveTab('note')}
                  className={`px-3 py-1 rounded-md transition-all ${
                    activeTab === 'note' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  📝 Note
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('call')}
                  className={`px-3 py-1 rounded-md transition-all ${
                    activeTab === 'call' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  📞 Log Call
                </button>
              </div>
            </div>
            
            <div className="space-y-3">
              <textarea
                className="w-full text-sm p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow resize-none bg-white font-medium"
                rows={3}
                placeholder={activeTab === 'note' ? 'Type note details here...' : 'Type call outcome and notes here...'}
                value={activeTab === 'note' ? newNote : callDetails}
                onChange={(e) => activeTab === 'note' ? setNewNote(e.target.value) : setCallDetails(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={activeTab === 'note' ? handleAddNote : handleLogCall}
                  disabled={activeTab === 'note' ? !newNote.trim() : !callDetails.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center font-bold"
                >
                  <Plus size={16} className="mr-1" /> {activeTab === 'note' ? 'Add Note' : 'Log Call'}
                </button>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-2">Activity Timeline</h3>
            {lead.interactions.length === 0 ? (
              <p className="text-sm text-gray-500 italic text-center py-4">No activity logged yet.</p>
            ) : (
              <div className="space-y-6">
                {lead.interactions.map((interaction, idx) => {
                  const isCall = interaction.type === 'Call';
                  const isStatus = interaction.type === 'Status Change';
                  const isWa = interaction.type === 'WhatsApp';
                  return (
                    <div key={interaction.id} className="flex relative">
                      {idx !== lead.interactions.length - 1 && (
                        <div className="absolute top-6 left-3.5 bottom-[-24px] w-0.5 bg-gray-100"></div>
                      )}
                      <div className={`z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 ${
                        isCall ? 'bg-blue-100 border-white text-blue-600' :
                        isStatus ? 'bg-purple-100 border-white text-purple-600' :
                        isWa ? 'bg-emerald-100 border-white text-emerald-600' :
                        'bg-gray-100 border-white text-gray-600'
                      }`}>
                        {isCall ? <PhoneCall size={12} /> : isStatus ? <Users size={12} /> : isWa ? <MessageSquare size={12} /> : <Edit3 size={12} />}
                      </div>
                      <div className="ml-4 w-full">
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{interaction.type}</span>
                          <span className="text-[10px] text-gray-400">{format(new Date(interaction.timestamp), 'MMM d, p')}</span>
                        </div>
                        <div className={`p-3 rounded-xl border text-sm w-full leading-relaxed whitespace-pre-wrap ${
                          isStatus ? 'bg-purple-50/50 border-purple-100 text-purple-900 italic' :
                          isWa ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900' :
                          'bg-gray-50 border-gray-100 text-gray-700'
                        }`}>
                          {interaction.details}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New Modals */}
      <SalesCallModal
        isOpen={isSalesCallOpen}
        onClose={() => setIsSalesCallOpen(false)}
        leadId={leadId}
        leadName={localLead?.studentName || ''}
        onSuccess={async (outcome) => {
          await refreshLeads();
          await fetchActivities();
          if (outcome === 'CALL_NOT_RECEIVED') fetchFollowUps();
          showSuccess(`Call outcome recorded: ${outcome.replace('_', ' ')}`);
        }}
      />

      <FollowUpSchedulerModal
        isOpen={isFollowUpOpen}
        onClose={() => setIsFollowUpOpen(false)}
        leadId={leadId}
        leadName={localLead?.studentName || ''}
        followUps={followUps}
        onRefresh={fetchFollowUps}
      />
      
      <ScheduleDemoModal 
        isOpen={isScheduleDemoOpen}
        onClose={() => setIsScheduleDemoOpen(false)}
        editingDemo={linkedDemo}
        defaultLeadId={lead.id}
        onSuccess={() => {
          setLinkedLoading(true);
          fetchWithAuth(`/demos?lead_id=${lead.id}`).then((demos) => {
            const latestDemo = (demos || []).sort((a: any, b: any) =>
              new Date(b.demo_time).getTime() - new Date(a.demo_time).getTime()
            )[0] || null;
            setLinkedDemo(latestDemo);
          }).finally(() => setLinkedLoading(false));
          fetchActivities();
        }}
      />
    </>
  );

  if (isPage) {
    return modalContent;
  }

  return (
    <div className="fixed inset-0 z-50 flex lg:justify-end modal-backdrop bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300" data-lenis-prevent onClick={onClose}>
      {modalContent}
    </div>
  );
};

export default LeadProfileModal;
