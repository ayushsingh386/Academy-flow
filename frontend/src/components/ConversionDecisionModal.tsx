 
import React, { useState } from 'react';
import { X, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  demoId: string;
  leadName: string;
  onSuccess: () => void;
}

const NOT_CONVERTED_REASONS = [
  'Fee issue', 'Timing issue', 'Parent not convinced',
  'Student not interested', 'Wants more trial',
  'Comparing other academies', 'Location issue', 'Other'
];

const ConversionDecisionModal: React.FC<Props> = ({ isOpen, onClose, demoId, leadName, onSuccess }) => {
  const [decision, setDecision] = useState<'CONVERTED' | 'NOT_CONVERTED' | null>(null);
  const [issueReason, setIssueReason] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!decision) return;
    if (decision === 'NOT_CONVERTED' && !issueReason) {
      toast('Please select a reason for not converting', 'error');
      return;
    }
    setLoading(true);
    
    try {
      await fetchWithAuth(`/demos/${demoId}/convert`, {
        method: 'POST',
        body: JSON.stringify({ decision, issue_reason: issueReason || undefined, notes })
      });
      onSuccess();
      onClose();
      setDecision(null); setIssueReason(''); setNotes('');
    } catch (err: any) {
      toast(err.message || 'Failed to record decision', 'error');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-md p-0 sm:p-4">
      <div className="modal-sheet bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-250">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900 text-base">Conversion Decision</h3>
            <p className="text-xs text-gray-500 mt-0.5 font-medium">{leadName}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl text-gray-400"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto max-h-[70vh] custom-scrollbar" data-lenis-prevent>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Admin Decision</p>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => { setDecision('CONVERTED'); setIssueReason(''); }}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                decision === 'CONVERTED'
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-green-300'
              }`}
            >
              <CheckCircle2 size={24} className={decision === 'CONVERTED' ? 'text-green-600' : 'text-gray-300'} />
              <span className={`font-bold text-sm ${decision === 'CONVERTED' ? 'text-green-700' : 'text-gray-500'}`}>
                Class Converted
              </span>
              <span className="text-xs text-gray-400 text-center">Student will be enrolled</span>
            </button>

            <button
              onClick={() => setDecision('NOT_CONVERTED')}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                decision === 'NOT_CONVERTED'
                  ? 'border-red-500 bg-red-50'
                  : 'border-gray-200 bg-white hover:border-red-300'
              }`}
            >
              <XCircle size={24} className={decision === 'NOT_CONVERTED' ? 'text-red-600' : 'text-gray-300'} />
              <span className={`font-bold text-sm ${decision === 'NOT_CONVERTED' ? 'text-red-700' : 'text-gray-500'}`}>
                Not Converted
              </span>
              <span className="text-xs text-gray-400 text-center">Lead will be closed</span>
            </button>
          </div>

          {decision === 'NOT_CONVERTED' && (
            <div className="space-y-3 animate-in slide-in-from-top-2 duration-200">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Issue Reason *</label>
                <select
                  value={issueReason}
                  onChange={e => setIssueReason(e.target.value)}
                  className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-red-400 outline-none appearance-none bg-white"
                >
                  <option value="">Select reason...</option>
                  {NOT_CONVERTED_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <textarea
                placeholder="Additional notes..."
                rows={2}
                className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-red-400 outline-none"
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>
          )}

          {decision === 'CONVERTED' && (
            <textarea
              placeholder="Notes for enrollment team (optional)..."
              rows={2}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none focus:ring-2 focus:ring-green-400 outline-none animate-in slide-in-from-top-2 duration-200"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={onClose}
              className="flex-1 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!decision || loading}
              className={`flex-1 py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                decision === 'CONVERTED' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {loading && <Loader2 size={14} className="animate-spin" />}
              {loading ? 'Saving...' : decision === 'CONVERTED' ? 'Confirm Conversion' : 'Close Lead'}
            </button>
          </div>
        </div>
        <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 4px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
        `}</style>
      </div>
    </div>
  );
};

export default ConversionDecisionModal;
