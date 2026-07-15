 
import React, { useState, useCallback } from 'react';
import { X, Phone, Calendar, ThumbsDown, Clock, CheckCircle, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  leadName: string;
  onSuccess: (outcome: string) => void;
}

type Outcome = 'DEMO_SCHEDULING' | 'FOLLOW_UP_NEEDED' | 'NOT_INTERESTED' | 'TALK_LATER' | 'DEMO_DONE_CLASS_LATER';

const OUTCOME_CONFIG: Record<Outcome, { label: string; desc: string; color: string; bg: string; icon: React.ElementType }> = {
  DEMO_SCHEDULING:       { label: 'Demo Scheduling',          desc: 'Lead agreed — schedule a demo class',            color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', icon: Calendar },
  FOLLOW_UP_NEEDED:      { label: 'Follow Up Needed',         desc: 'No answer or requested follow up',               color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200',  icon: Phone },
  NOT_INTERESTED:        { label: 'Not Interested (Lost)',    desc: 'Lead declined — capture reason & close',         color: 'text-red-700',    bg: 'bg-red-50 border-red-200',      icon: ThumbsDown },
  TALK_LATER:            { label: 'Talk Later',               desc: 'Evaluating — schedule re-contact',               color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200', icon: Clock },
  DEMO_DONE_CLASS_LATER: { label: 'Demo Done - Class Later',  desc: 'Demo done but want class after some duration',   color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200',icon: CheckCircle },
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

  // Detail fields
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  const reset = useCallback(() => {
    setStep('select');
    setSelectedOutcome(null);
    setNotes('');
    setReason('');
    setFollowUpDate('');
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
      const formattedFollowUpDate = followUpDate ? new Date(followUpDate).toISOString() : null;

      if (selectedOutcome === 'NOT_INTERESTED') {
        await fetchWithAuth(`/leads/${leadId}/mark-not-interested`, {
          method: 'POST',
          body: JSON.stringify({
            reason: reason, notes: notes,
            re_engage_after: formattedFollowUpDate,
            re_engage_possible: !!followUpDate
          })
        });

        await fetchWithAuth('/activities/call', {
          method: 'POST',
          body: JSON.stringify({ lead_id: leadId, call_notes: `${OUTCOME_CONFIG[selectedOutcome].label}. Reason: ${reason}. ${notes}` })
        });
      } else {
        // Generic call outcome update that updates stage
        await fetchWithAuth(`/leads/${leadId}`, {
          method: 'PUT',
          body: JSON.stringify({
            stage: selectedOutcome,
            follow_up_note: notes,
            next_follow_up_at: formattedFollowUpDate,
            last_contacted_at: new Date().toISOString()
          })
        });
        
        // Log call activity separately
        await fetchWithAuth('/activities/call', {
          method: 'POST',
          body: JSON.stringify({ lead_id: leadId, call_notes: `${OUTCOME_CONFIG[selectedOutcome].label}. ${notes}` })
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

              {/* DEMO_SCHEDULING */}
              {selectedOutcome === 'DEMO_SCHEDULING' && (
                <div className="space-y-3">
                  <div className="p-4 bg-purple-50 rounded-xl text-sm text-purple-700 font-medium">
                    ✅ Lead stage will be updated to <strong>Demo Scheduling</strong>.
                  </div>
                  <textarea placeholder="Notes (optional)..." rows={2}
                    className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-purple-400 outline-none"
                    value={notes} onChange={e => setNotes(e.target.value)}
                  />
                </div>
              )}

              {/* FOLLOW_UP_NEEDED or TALK_LATER or DEMO_DONE_CLASS_LATER */}
              {['FOLLOW_UP_NEEDED', 'TALK_LATER', 'DEMO_DONE_CLASS_LATER'].includes(selectedOutcome) && (
                <div className="space-y-3">
                  <div className={`p-3 border rounded-xl text-xs font-medium flex items-start gap-2 ${cfg.bg} ${cfg.color}`}>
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
                  <textarea
                    placeholder="Notes (optional)..."
                    rows={2}
                    className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 outline-none"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                  />
                </div>
              )}

              {/* NOT_INTERESTED */}
              {selectedOutcome === 'NOT_INTERESTED' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Reason *</label>
                    <select
                      value={reason}
                      onChange={e => setReason(e.target.value)}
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
                      value={notes} onChange={e => setNotes(e.target.value)}
                    />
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
              disabled={loading || (selectedOutcome === 'NOT_INTERESTED' && !reason) || (['FOLLOW_UP_NEEDED', 'TALK_LATER', 'DEMO_DONE_CLASS_LATER'].includes(selectedOutcome as any) && !followUpDate)}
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
