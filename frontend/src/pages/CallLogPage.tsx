import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Calendar, ThumbsDown, Clock, CheckCircle, Loader2, MessageSquare, Video, Users } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useLeads } from '../hooks/useLeads';
import { STAGES } from '../types';

type Outcome = 'DEMO_SCHEDULING' | 'FOLLOW_UP_NEEDED' | 'NOT_INTERESTED' | 'TALK_LATER' | 'DEMO_DONE_CLASS_LATER';

const OUTCOME_CONFIG: Record<Outcome, { label: string; desc: string; color: string; bg: string; borderColor: string; ringColor: string; icon: React.ElementType }> = {
  DEMO_SCHEDULING:       { label: 'Demo Scheduling',          desc: 'Lead agreed — schedule a demo class',            color: 'text-purple-700', bg: 'bg-purple-50',  borderColor: 'border-purple-200', ringColor: 'ring-purple-200', icon: Calendar },
  FOLLOW_UP_NEEDED:      { label: 'Follow Up Needed',         desc: 'No answer or requested follow up',               color: 'text-amber-700',  bg: 'bg-amber-50',   borderColor: 'border-amber-200',  ringColor: 'ring-amber-200',  icon: Phone },
  NOT_INTERESTED:        { label: 'Not Interested (Lost)',    desc: 'Lead declined — capture reason & close',         color: 'text-red-700',    bg: 'bg-red-50',     borderColor: 'border-red-200',    ringColor: 'ring-red-200',    icon: ThumbsDown },
  TALK_LATER:            { label: 'Talk Later',               desc: 'Evaluating — schedule re-contact',               color: 'text-orange-700', bg: 'bg-orange-50',  borderColor: 'border-orange-200', ringColor: 'ring-orange-200', icon: Clock },
  DEMO_DONE_CLASS_LATER: { label: 'Demo Done - Class Later',  desc: 'Demo done but want class after some duration',   color: 'text-indigo-700', bg: 'bg-indigo-50',  borderColor: 'border-indigo-200', ringColor: 'ring-indigo-200', icon: CheckCircle },
};

const NOT_INTERESTED_REASONS = [
  'Too expensive', 'Child not interested', 'No time', 'Joined another academy',
  'Online not preferred', 'Will decide later', 'Other'
];

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
}

const CallLogPage: React.FC = () => {
  const navigate = useNavigate();
  const { id: leadId } = useParams<{ id: string }>();
  const { leads, refreshLeads } = useLeads();
  const { toast } = useToast();

  const lead = leads.find(l => l.id === leadId);

  // Active status tab filter
  const [activeTab, setActiveTab] = useState<string>('all');

  // Outcome form
  const [selectedOutcome, setSelectedOutcome] = useState<Outcome | null>(null);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  // Demo scheduling state
  const [coachesList, setCoachesList] = useState<any[]>([]);
  const [demoCoachId, setDemoCoachId] = useState('');
  const [demoDate, setDemoDate] = useState('');
  const [demoTimeString, setDemoTimeString] = useState('10:00');
  const [demoLink, setDemoLink] = useState('');

  // Generate 15-minute time intervals
  const TIME_OPTIONS = Array.from({ length: 24 * 4 }).map((_, i) => {
    const h = Math.floor(i / 4);
    const m = (i % 4) * 15;
    const hh = h.toString().padStart(2, '0');
    const mm = m.toString().padStart(2, '0');
    const labelH = h % 12 || 12;
    const ampm = h < 12 ? 'AM' : 'PM';
    return { value: `${hh}:${mm}`, label: `${labelH}:${mm} ${ampm}` };
  });

  // Activity log
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  const fetchActivities = useCallback(async () => {
    if (!leadId) return;
    setActivitiesLoading(true);
    try {
      const data = await fetchWithAuth(`/activities/${leadId}`);
      setActivities(data || []);
    } catch {
      setActivities([]);
    } finally {
      setActivitiesLoading(false);
    }
  }, [leadId]);

  const matchActivityToStage = (content: string, stage: string) => {
    const text = content.toLowerCase();
    
    // Map stage to corresponding outcome config labels or db tags
    if (stage === 'New') {
      return text.includes('new') || text.includes('stage changed to new');
    }
    if (stage === 'Demo Scheduling') {
      return text.includes('demo scheduling') || text.includes('demo_scheduling');
    }
    if (stage === 'Follow Up Needed') {
      return text.includes('follow up') || text.includes('follow_up_needed');
    }
    if (stage === 'Talk Later') {
      return text.includes('talk later') || text.includes('talk_later');
    }
    if (stage === 'Demo Done - Class Later') {
      return text.includes('demo done') || text.includes('class later') || text.includes('demo_done_class_later');
    }
    if (stage === 'Not Interested (Lost)') {
      return text.includes('lost') || text.includes('not interested') || text.includes('mark-lost');
    }
    if (stage === 'Converted') {
      return text.includes('converted');
    }
    return false;
  };

  const filteredActivities = activities.filter((activity) => {
    if (activeTab === 'all') return true;
    return matchActivityToStage(activity.content, activeTab);
  });

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  useEffect(() => {
    fetchWithAuth(`/coaches`)
      .then((coaches: any[]) => setCoachesList(coaches || []))
      .catch(() => {});
  }, []);

  const reset = () => {
    setSelectedOutcome(null);
    setNotes('');
    setReason('');
    setFollowUpDate('');
    setDemoCoachId('');
    setDemoDate('');
    setDemoTimeString('10:00');
    setDemoLink('');
  };

  const handleSubmit = async () => {
    if (!selectedOutcome || !leadId) return;
    setLoading(true);

    try {
      // Convert HTML input dates to full ISO strings for backend validation
      const formattedFollowUpDate = followUpDate ? new Date(followUpDate).toISOString() : null;
      const formattedDemoTime = (demoDate && demoTimeString) ? new Date(`${demoDate}T${demoTimeString}:00`).toISOString() : null;

      if (selectedOutcome === 'NOT_INTERESTED') {
        await fetchWithAuth(`/leads/${leadId}/mark-not-interested`, {
          method: 'POST',
          body: JSON.stringify({
            reason, notes,
            re_engage_after: formattedFollowUpDate,
            re_engage_possible: !!followUpDate
          })
        });

        await fetchWithAuth('/activities/call', {
          method: 'POST',
          body: JSON.stringify({ lead_id: leadId, call_notes: `${OUTCOME_CONFIG[selectedOutcome].label}. Reason: ${reason}. ${notes}` })
        });
      } else if (selectedOutcome === 'DEMO_SCHEDULING') {
        // Schedule Demo First
        await fetchWithAuth(`/demos`, {
          method: 'POST',
          body: JSON.stringify({
            lead_id: leadId,
            coach_id: demoCoachId,
            demo_time: formattedDemoTime,
            demo_link: demoLink,
            notes: notes
          })
        });
        
        // Then Update Stage
        await fetchWithAuth(`/leads/${leadId}`, {
          method: 'PUT',
          body: JSON.stringify({
            stage: 'DEMO_SCHEDULING',
            follow_up_note: notes,
            last_contacted_at: new Date().toISOString()
          })
        });

        await fetchWithAuth('/activities/call', {
          method: 'POST',
          body: JSON.stringify({ lead_id: leadId, call_notes: `${OUTCOME_CONFIG[selectedOutcome].label}. ${notes}` })
        });
      } else {
        await fetchWithAuth(`/leads/${leadId}`, {
          method: 'PUT',
          body: JSON.stringify({
            stage: selectedOutcome,
            follow_up_note: notes,
            next_follow_up_at: formattedFollowUpDate,
            last_contacted_at: new Date().toISOString()
          })
        });

        await fetchWithAuth('/activities/call', {
          method: 'POST',
          body: JSON.stringify({ lead_id: leadId, call_notes: `${OUTCOME_CONFIG[selectedOutcome].label}. ${notes}` })
        });
      }

      toast('Call outcome saved successfully!', 'success');
      reset();
      await refreshLeads();
      await fetchActivities();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Something went wrong.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = selectedOutcome && !loading && (
    (selectedOutcome === 'DEMO_SCHEDULING' && demoCoachId && demoDate && demoTimeString) ||
    (selectedOutcome === 'NOT_INTERESTED' && reason) ||
    (['FOLLOW_UP_NEEDED', 'TALK_LATER', 'DEMO_DONE_CLASS_LATER'].includes(selectedOutcome) && followUpDate)
  );

  const currentStageInfo = lead ? STAGES.find(s => s.id === lead.stage) : null;

  if (!leadId) {
    return (
      <div className="p-8 text-center text-slate-400">
        <p>No lead specified.</p>
        <button onClick={() => navigate('/leads')} className="mt-4 text-blue-600 font-bold hover:underline">← Back to Leads</button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-500">
      {/* Back header */}
      <div className="flex items-center justify-between bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/leads')}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-all active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
              <Phone className="text-blue-600" size={20} />
              Call Log — {lead?.studentName || 'Lead'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                {lead?.parentName || ''} • {lead?.phone || ''}
              </p>
              {currentStageInfo && (
                <span className={`px-3 py-0.5 text-[9px] font-bold rounded-lg uppercase tracking-wider ${currentStageInfo.color}`}>
                  {currentStageInfo.title}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest whitespace-nowrap transition-all ${
            activeTab === 'all'
              ? 'bg-slate-900 text-white shadow-lg'
              : 'bg-white text-slate-500 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          All States
        </button>
        {STAGES.map(stage => (
          <button
            key={stage.id}
            onClick={() => setActiveTab(stage.id)}
            className={`px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest whitespace-nowrap transition-all border ${
              activeTab === stage.id
                ? `${stage.color} shadow-md`
                : 'bg-white text-slate-400 border-slate-100 hover:bg-slate-50'
            }`}
          >
            {stage.title}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-6">
        {/* Top: States (Left) & Actions (Right) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Left: States (Outcome Selection) */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden h-full">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Log Call Outcome</h2>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">Select what happened on the call</p>
            </div>

            <div className="p-4 flex flex-col gap-2">
              {(Object.entries(OUTCOME_CONFIG) as [Outcome, typeof OUTCOME_CONFIG[Outcome]][]).map(([key, conf]) => (
                <button
                  key={key}
                  onClick={() => { setSelectedOutcome(key); setNotes(''); setReason(''); setFollowUpDate(''); }}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all hover:shadow-sm active:scale-[0.99] ${
                    selectedOutcome === key
                      ? `${conf.bg} ${conf.borderColor} ring-2 ring-offset-1 ${conf.ringColor}`
                      : `bg-white border-slate-100 hover:${conf.bg}`
                  }`}
                >
                  <div className={`p-2 rounded-lg ${selectedOutcome === key ? conf.bg : 'bg-slate-50'} ${conf.color}`}>
                    <conf.icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-bold text-sm ${selectedOutcome === key ? conf.color : 'text-slate-700'}`}>{conf.label}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{conf.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Actions (Detail Form) */}
          <div className="h-full">
            {selectedOutcome ? (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4 animate-in fade-in duration-200">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Outcome Details</h3>

                {/* DEMO_SCHEDULING */}
                {selectedOutcome === 'DEMO_SCHEDULING' && (
                  <div className="space-y-4">
                    <div className="p-3 bg-purple-50 rounded-xl text-sm text-purple-700 font-medium border border-purple-100">
                      ✅ Lead stage will be updated to <strong>Demo Scheduling</strong>. Please fill out demo details.
                    </div>
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Coach *</label>
                        <select 
                          className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none appearance-none bg-white"
                          value={demoCoachId}
                          onChange={(e) => setDemoCoachId(e.target.value)}
                        >
                          <option value="">Select Coach</option>
                          {coachesList.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5 flex items-center gap-2">
                          <Calendar size={12} /> Date & Time *
                        </label>
                        <div className="flex gap-2">
                          <input 
                            type="date" 
                            value={demoDate}
                            onChange={(e) => setDemoDate(e.target.value)}
                            min={new Date().toISOString().slice(0, 10)}
                            className="w-1/2 p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none"
                          />
                          <select
                            value={demoTimeString}
                            onChange={(e) => setDemoTimeString(e.target.value)}
                            className="w-1/2 p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none appearance-none bg-white cursor-pointer hover:bg-gray-50 transition-colors"
                          >
                            {TIME_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5 flex items-center gap-2">
                        <Video size={12} /> Google Meet / Zoom Link (Optional)
                      </label>
                      <input 
                        type="url" 
                        placeholder="https://meet.google.com/..."
                        value={demoLink}
                        onChange={(e) => setDemoLink(e.target.value)}
                        className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* FOLLOW_UP / TALK_LATER / DEMO_DONE */}
                {['FOLLOW_UP_NEEDED', 'TALK_LATER', 'DEMO_DONE_CLASS_LATER'].includes(selectedOutcome) && (
                  <div className="space-y-3">
                    <div className={`p-3 border rounded-xl text-xs font-medium flex items-start gap-2 ${OUTCOME_CONFIG[selectedOutcome].bg} ${OUTCOME_CONFIG[selectedOutcome].borderColor} ${OUTCOME_CONFIG[selectedOutcome].color}`}>
                      <Clock size={14} className="mt-0.5 shrink-0" />
                      Please set a follow-up date and time for this lead.
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Follow-up Date & Time *</label>
                      <input type="datetime-local" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                        className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* NOT_INTERESTED */}
                {selectedOutcome === 'NOT_INTERESTED' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Reason *</label>
                      <select value={reason} onChange={e => setReason(e.target.value)}
                        className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-red-400 outline-none appearance-none bg-white"
                      >
                        <option value="">Select reason...</option>
                        {NOT_INTERESTED_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Re-engage after (optional)</label>
                      <input type="date" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-red-400 outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Notes — always visible */}
                <textarea placeholder="Notes (optional)..." rows={3}
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 outline-none"
                  value={notes} onChange={e => setNotes(e.target.value)}
                />

                <div className="flex gap-3">
                  <button onClick={reset}
                    className="flex-1 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={!canSubmit}
                    className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
                    {loading ? 'Saving...' : 'Confirm Outcome'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 border-dashed rounded-2xl flex flex-col items-center justify-center h-full min-h-[300px] p-8 text-center">
                <Clock size={36} className="text-slate-300 mb-4" />
                <p className="text-sm font-bold text-slate-500">No Outcome Selected</p>
                <p className="text-[11px] font-medium text-slate-400 mt-2 max-w-[200px]">
                  Please select an outcome state from the left panel to log the call details.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom: Activity Timeline */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Call & Activity History</h2>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                {activeTab === 'all' 
                  ? `${activities.length} entries logged` 
                  : `${filteredActivities.length} of ${activities.length} entries matching`}
              </p>
            </div>
            <button onClick={fetchActivities} className="p-2 hover:bg-slate-200 rounded-lg transition-colors text-slate-400">
              <Loader2 size={14} className={activitiesLoading ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="p-4 max-h-[600px] overflow-y-auto space-y-3" data-lenis-prevent>
            {activitiesLoading ? (
              <div className="flex items-center justify-center py-12 gap-2 text-slate-400">
                <Loader2 size={16} className="animate-spin" /> Loading activities...
              </div>
            ) : activities.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare size={32} className="text-slate-200 mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-400">No activities logged yet</p>
                <p className="text-[10px] text-slate-300 mt-1">Use the panel on the left to log call outcomes</p>
              </div>
            ) : filteredActivities.length === 0 ? (
              <div className="text-center py-12">
                <MessageSquare size={32} className="text-slate-200 mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-400">No activities match this filter</p>
                <p className="text-[10px] text-slate-300 mt-1">Try selecting "All States" or another tab</p>
              </div>
            ) : (
              filteredActivities
                .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                .map((activity) => {
                  const isCall = activity.activity_type === 'CALL';
                  const isNote = activity.activity_type === 'NOTE';
                  const isWhatsApp = activity.activity_type === 'WHATSAPP_SENT';
                  const isStageChange = activity.activity_type === 'STAGE_CHANGE' || activity.activity_type === 'STAGE_CHANGED';

                  return (
                    <div key={activity.id} className="flex gap-3 group">
                      <div className="flex flex-col items-center">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isCall ? 'bg-blue-100 text-blue-600' :
                          isWhatsApp ? 'bg-emerald-100 text-emerald-600' :
                          isNote ? 'bg-amber-100 text-amber-600' :
                          isStageChange ? 'bg-purple-100 text-purple-600' :
                          'bg-slate-100 text-slate-400'
                        }`}>
                          {isCall ? <Phone size={14} /> :
                           isWhatsApp ? <MessageSquare size={14} /> :
                           isStageChange ? <Users size={14} /> :
                           <MessageSquare size={14} />}
                        </div>
                        <div className="w-px flex-1 bg-slate-100 mt-1" />
                      </div>
                      <div className="pb-4 flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className={`text-[10px] font-bold uppercase tracking-widest ${
                            isCall ? 'text-blue-600' : 
                            isWhatsApp ? 'text-emerald-600' : 
                            isStageChange ? 'text-purple-600' : 
                            'text-slate-400'
                          }`}>
                            {activity.activity_type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(activity.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className={`text-sm font-medium mt-1 leading-relaxed ${isStageChange ? 'text-purple-900 italic bg-purple-50/40 p-2 rounded-lg border border-purple-100/50' : 'text-slate-700'}`}>
                          {activity.content}
                        </p>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CallLogPage;
