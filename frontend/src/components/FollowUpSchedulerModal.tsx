 
import React, { useState } from 'react';
import { X, Clock, CheckCircle, SkipForward, Loader2, Phone } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { format } from 'date-fns';
import { useToast } from '../context/ToastContext';

interface FollowUp {
  id: string;
  lead_id: string;
  scheduled_at: string;
  attempt_number: number;
  status: 'pending' | 'done' | 'skipped' | 'overdue';
  notes: string;
  outcome?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  leadId: string;
  leadName: string;
  followUps: FollowUp[];
  onRefresh: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700 border-amber-200',
  done:    'bg-green-100 text-green-700 border-green-200',
  skipped: 'bg-gray-100 text-gray-500 border-gray-200',
  overdue: 'bg-red-100 text-red-700 border-red-200',
};

const FollowUpSchedulerModal: React.FC<Props> = ({ isOpen, onClose, leadId, leadName, followUps, onRefresh }) => {
  const [loading, setLoading] = useState<string | null>(null);
  const [outcomeText, setOutcomeText] = useState<Record<string, string>>({});
  const { toast } = useToast();

  if (!isOpen) return null;

  const updateFollowUp = async (id: string, status: 'done' | 'skipped', outcome?: string) => {
    setLoading(id);
    
    try {
      await fetchWithAuth(`/follow-ups/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, outcome: outcome || undefined })
      });
      onRefresh();
    } catch (err: any) {
      toast(err.message || 'Update failed', 'error');
    } finally { setLoading(null); }
  };

  const handleAddManual = async () => {
    setLoading('new');
    
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      await fetchWithAuth('/follow-ups', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: leadId,
          scheduled_at: tomorrow.toISOString(),
          notes: 'Manual follow-up',
          attempt_number: (followUps.length || 0) + 1
        })
      });
      onRefresh();
    } catch (err: any) {
      toast(err.message || 'Failed', 'error');
    } finally { setLoading(null); }
  };

  const pending = followUps.filter(f => f.status === 'pending' || f.status === 'overdue');
  const done    = followUps.filter(f => f.status === 'done' || f.status === 'skipped');

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4" 
      data-lenis-prevent
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-sheet bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-250">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
              <Clock size={16} className="text-amber-500" /> Follow-up Schedule
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 font-medium">{leadName}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl text-gray-400">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto" data-lenis-prevent>
          

          {followUps.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Clock size={32} className="mx-auto mb-3 opacity-40" />
              <p className="font-medium text-sm">No follow-ups scheduled</p>
              <p className="text-xs mt-1">Log a CNR outcome to auto-generate follow-ups</p>
            </div>
          ) : (
            <>
              {pending.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Upcoming ({pending.length})</p>
                  <div className="space-y-2">
                    {pending.map(fu => (
                      <div key={fu.id} className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center">
                              {fu.attempt_number}
                            </span>
                            <span className="font-bold text-sm text-gray-900">
                              {format(new Date(fu.scheduled_at), 'EEE, MMM d')}
                            </span>
                          </div>
                          <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${STATUS_STYLES[fu.status]}`}>
                            {fu.status}
                          </span>
                        </div>
                        <div className="flex gap-2 mt-2">
                          <input type="text" placeholder="Outcome..."
                            className="flex-1 text-xs p-2 border border-gray-200 rounded-lg outline-none"
                            value={outcomeText[fu.id] || ''}
                            onChange={e => setOutcomeText(prev => ({ ...prev, [fu.id]: e.target.value }))}
                          />
                          <button onClick={() => updateFollowUp(fu.id, 'done', outcomeText[fu.id])}
                            disabled={!!loading}
                            className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700 disabled:opacity-50 flex items-center gap-1">
                            {loading === fu.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />} Done
                          </button>
                          <button onClick={() => updateFollowUp(fu.id, 'skipped')} disabled={!!loading}
                            className="px-3 py-1.5 bg-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-300 disabled:opacity-50">
                            <SkipForward size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {done.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">History ({done.length})</p>
                  <div className="space-y-1">
                    {done.map(fu => (
                      <div key={fu.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                        <span className={`w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${STATUS_STYLES[fu.status]}`}>
                          {fu.attempt_number}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-700">{format(new Date(fu.scheduled_at), 'MMM d, yyyy')}</p>
                          {fu.outcome && <p className="text-xs text-gray-500 truncate">{fu.outcome}</p>}
                        </div>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${STATUS_STYLES[fu.status]}`}>
                          {fu.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <button onClick={handleAddManual} disabled={!!loading}
            className="w-full py-3 border-2 border-dashed border-gray-200 rounded-2xl text-sm font-bold text-gray-400 hover:border-blue-300 hover:text-blue-500 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
            {loading === 'new' ? <Loader2 size={14} className="animate-spin" /> : <Phone size={14} />}
            + Add Manual Follow-up
          </button>
        </div>
      </div>
    </div>
  );
};

export default FollowUpSchedulerModal;
