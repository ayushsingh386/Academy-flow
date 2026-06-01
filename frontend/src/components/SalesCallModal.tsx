 
import React, { useState, useCallback } from 'react';
import { X, Phone, Calendar, ThumbsDown, Search, Clock, CheckCircle, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  leadName: string;
  onSuccess: (outcome: string) => void;
}

type Outcome = 'DEMO_SCHEDULED' | 'CALL_NOT_RECEIVED' | 'NOT_INTERESTED' | 'OTHER_OPTIONS' | 'SCHEDULE_FOLLOW_UP';

const OUTCOME_CONFIG: Record<Outcome, { label: string; desc: string; color: string; bg: string; icon: React.ElementType }> = {
  DEMO_SCHEDULED:    { label: 'Demo Scheduled',           desc: 'Lead agreed — schedule a demo class',            color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-200',    icon: Calendar },
  CALL_NOT_RECEIVED: { label: 'Call Not Received',        desc: 'No answer — auto follow-ups will be created',   color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200',  icon: Phone },
  NOT_INTERESTED:    { label: 'Not Interested',           desc: 'Lead declined — capture reason & close',        color: 'text-red-700',    bg: 'bg-red-50 border-red-200',      icon: ThumbsDown },
  OTHER_OPTIONS:     { label: 'Looking for Other Options', desc: 'Evaluating — schedule re-contact & track',     color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: Search },
  SCHEDULE_FOLLOW_UP:{ label: 'Schedule Follow Up',       desc: 'Schedule a specific follow-up date and time',    color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200',icon: Clock },
};

const NOT_INTERESTED_REASONS = [
  'Too expensive', 'Child not interested', 'No time', 'Joined another academy',
  'Online not preferred', 'Will decide later', 'Other'
];

const SalesCallModal: React.FC<Props> = ({ isOpen, onClose, leadId, leadName, onSuccess }) => {
  const [step, setStep] = useState<'select' | 'detail'>('select');
  const [selectedOutcome, setSelectedOutcome] = useState<Outcome | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Not Interested fields
  const [niReason, setNiReason] = useState('');
  const [niNotes, setNiNotes] = useState('');
  const [niReengage, setNiReengage] = useState('');

  // Other Options fields
  const [ooCompetitor, setOoCompetitor] = useState('');
  const [ooFollowUp, setOoFollowUp] = useState('');
  const [ooNotes, setOoNotes] = useState('');

  // CNR notes
  const [cnrNotes, setCnrNotes] = useState('');

  // Follow-up fields
  const [sfuDate, setSfuDate] = useState('');
  const [sfuNotes, setSfuNotes] = useState('');

  const reset = useCallback(() => {
    setStep('select');
    setSelectedOutcome(null);
    
    setNiReason(''); setNiNotes(''); setNiReengage('');
    setOoCompetitor(''); setOoFollowUp(''); setOoNotes('');
    setCnrNotes('');
    setSfuDate(''); setSfuNotes('');
  }, []);

  if (!isOpen) return null;

  const handleSelectOutcome = (o: Outcome) => {
    setSelectedOutcome(o);
    setStep('detail');
    
  };

  const handleSubmit = async () => {
    if (!selectedOutcome) return;
    setLoading(true);
    

    try {
      if (selectedOutcome === 'DEMO_SCHEDULED') {
        await fetchWithAuth(`/leads/${leadId}/call-outcome`, {
          method: 'POST', body: JSON.stringify({ outcome: 'DEMO_SCHEDULED', notes: 'Demo scheduled' })
        });

      } else if (selectedOutcome === 'CALL_NOT_RECEIVED') {
        await fetchWithAuth(`/leads/${leadId}/call-outcome`, {
          method: 'POST', body: JSON.stringify({ outcome: 'CALL_NOT_RECEIVED', notes: cnrNotes })
        });
        // Auto-create follow-up series
        await fetchWithAuth('/follow-ups/auto', {
          method: 'POST', body: JSON.stringify({ lead_id: leadId })
        });

      } else if (selectedOutcome === 'NOT_INTERESTED') {
        await fetchWithAuth(`/leads/${leadId}/mark-not-interested`, {
          method: 'POST',
          body: JSON.stringify({
            reason: niReason, notes: niNotes,
            re_engage_after: niReengage || null,
            re_engage_possible: !!niReengage
          })
        });

      } else if (selectedOutcome === 'OTHER_OPTIONS') {
        await fetchWithAuth(`/leads/${leadId}/other-options`, {
          method: 'POST',
          body: JSON.stringify({
            competitor_notes: ooCompetitor,
            follow_up_after: ooFollowUp || null,
            re_contact_notes: ooNotes
          })
        });

      } else if (selectedOutcome === 'SCHEDULE_FOLLOW_UP') {
        await fetchWithAuth(`/leads/${leadId}/callback`, {
          method: 'POST', body: JSON.stringify({ callbackDate: sfuDate, note: sfuNotes })
        });
      }

      onSuccess(selectedOutcome);
      reset();
      onClose();
    } catch (err: any) {
      toast(err.message || 'Something went wrong. Please retry.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const cfg = selectedOutcome ? OUTCOME_CONFIG[selectedOutcome] : null;

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-0 sm:p-4" 
      data-lenis-prevent
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-sheet bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900 text-base">Log Call Outcome</h3>
            <p className="text-xs text-gray-500 mt-0.5 font-medium">{leadName}</p>
          </div>
          <button onClick={() => { reset(); onClose(); }} className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-400">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto" data-lenis-prevent>
          

          {/* STEP 1 — Select outcome */}
          {step === 'select' && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">What happened on the call?</p>
              {(Object.entries(OUTCOME_CONFIG) as [Outcome, typeof OUTCOME_CONFIG[Outcome]][]).map(([key, conf]) => (
                <button
                  key={key}
                  onClick={() => handleSelectOutcome(key)}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all hover:shadow-sm active:scale-[0.99] ${conf.bg}`}
                >
                  <div className={`p-2.5 rounded-xl bg-white/80 ${conf.color}`}>
                    <conf.icon size={18} />
                  </div>
                  <div>
                    <p className={`font-bold text-sm ${conf.color}`}>{conf.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{conf.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* STEP 2 — Detail form per outcome */}
          {step === 'detail' && selectedOutcome && cfg && (
            <div className="space-y-4">
              <button onClick={() => setStep('select')} className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1">
                ← Back
              </button>

              <div className={`flex items-center gap-3 p-3 rounded-xl border ${cfg.bg}`}>
                <cfg.icon size={16} className={cfg.color} />
                <span className={`font-bold text-sm ${cfg.color}`}>{cfg.label}</span>
              </div>

              {/* DEMO_SCHEDULED — no extra fields needed, just confirm */}
              {selectedOutcome === 'DEMO_SCHEDULED' && (
                <div className="p-4 bg-blue-50 rounded-xl text-sm text-blue-700 font-medium">
                  ✅ Lead stage will be updated to <strong>Demo</strong>. Proceed to schedule the demo session.
                </div>
              )}

              {/* CALL_NOT_RECEIVED */}
              {selectedOutcome === 'CALL_NOT_RECEIVED' && (
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700 font-medium flex items-start gap-2">
                    <Clock size={14} className="mt-0.5 shrink-0" />
                    Auto follow-up reminders will be scheduled for Day 2, 5, 7, and 20.
                  </div>
                  <textarea
                    placeholder="Notes (optional)..."
                    rows={2}
                    className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-amber-400 outline-none"
                    value={cnrNotes}
                    onChange={e => setCnrNotes(e.target.value)}
                  />
                </div>
              )}

              {/* NOT_INTERESTED */}
              {selectedOutcome === 'NOT_INTERESTED' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Reason *</label>
                    <select
                      value={niReason}
                      onChange={e => setNiReason(e.target.value)}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-red-400 outline-none appearance-none bg-white"
                    >
                      <option value="">Select reason...</option>
                      {NOT_INTERESTED_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Notes</label>
                    <textarea placeholder="Additional context..." rows={2}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-red-400 outline-none"
                      value={niNotes} onChange={e => setNiNotes(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Re-engage after (optional)</label>
                    <input type="date" value={niReengage} onChange={e => setNiReengage(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-red-400 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* OTHER_OPTIONS */}
              {selectedOutcome === 'OTHER_OPTIONS' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Competitor / Reason</label>
                    <input type="text" placeholder="e.g. Thinking of ChessBase India online..."
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none"
                      value={ooCompetitor} onChange={e => setOoCompetitor(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Follow-up date</label>
                    <input type="date" value={ooFollowUp} onChange={e => setOoFollowUp(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-purple-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Re-contact notes</label>
                    <textarea placeholder="Strategy for follow-up..." rows={2}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-purple-400 outline-none"
                      value={ooNotes} onChange={e => setOoNotes(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* SCHEDULE_FOLLOW_UP */}
              {selectedOutcome === 'SCHEDULE_FOLLOW_UP' && (
                <div className="space-y-3">
                  <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-medium">
                    This will schedule a reminder task and update the lead's follow-up date.
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Date & Time *</label>
                    <input type="datetime-local" value={sfuDate} onChange={e => setSfuDate(e.target.value)}
                      min={new Date().toISOString().slice(0, 16)}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Notes (optional)</label>
                    <textarea placeholder="Details about this follow-up..." rows={2}
                      className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-indigo-400 outline-none"
                      value={sfuNotes} onChange={e => setSfuNotes(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {step === 'detail' && (
          <div className="px-5 pb-5 flex gap-3">
            <button onClick={() => { reset(); onClose(); }}
              className="flex-1 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || (selectedOutcome === 'NOT_INTERESTED' && !niReason) || (selectedOutcome === 'SCHEDULE_FOLLOW_UP' && !sfuDate)}
              className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
              {loading ? 'Saving...' : 'Confirm Outcome'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesCallModal;
