 
import React, { useState, useEffect } from 'react';
import { X, CalendarOff, AlertCircle, CheckCircle, Loader2, Bell } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Coach { id: string; name: string; email?: string; }

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  prefillCoachId?: string;
}

const ABSENCE_REASONS = [
  'Personal emergency', 'Medical appointment', 'Family event',
  'Network/tech issue', 'Travel', 'Other'
];

const CoachAbsenceModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, prefillCoachId }) => {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const [form, setForm] = useState({
    coach_id: prefillCoachId || '',
    absence_date: new Date().toISOString().split('T')[0],
    reason: '',
    substitute_coach_id: '',
    notify_students: false,
    notes: ''
  });

  useEffect(() => {
    if (isOpen) {
      fetchWithAuth('/coaches').then(d => setCoaches(d || [])).catch(() => {});
      if (prefillCoachId) setForm(p => ({ ...p, coach_id: prefillCoachId }));
    }
  }, [isOpen, prefillCoachId]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!form.coach_id || !form.absence_date) {
      toast('Coach and absence date are required', 'error');
      return;
    }
    setLoading(true);
    
    try {
      await fetchWithAuth('/coach-absences', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          substitute_coach_id: form.substitute_coach_id || undefined
        })
      });
      onSuccess?.();
      onClose();
      setForm({
        coach_id: '', absence_date: new Date().toISOString().split('T')[0],
        reason: '', substitute_coach_id: '', notify_students: false, notes: ''
      });
    } catch (e: any) {
      toast(e.message || 'Failed to record absence', 'error');
    } finally { setLoading(false); }
  };

  const absentCoach = coaches.find(c => c.id === form.coach_id);
  const substituteCoaches = coaches.filter(c => c.id !== form.coach_id);

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-0 sm:p-4">
      <div className="modal-sheet bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-250">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
            <CalendarOff size={16} className="text-orange-500" />
            Report Coach Absence
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl text-gray-400">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto" data-lenis-prevent>
          

          {/* Coach select */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Absent Coach *</label>
            <select
              value={form.coach_id}
              onChange={e => setForm(p => ({ ...p, coach_id: e.target.value }))}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-orange-400 appearance-none bg-white"
            >
              <option value="">Select coach...</option>
              {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          {/* Date */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Absence Date *</label>
            <input type="date"
              value={form.absence_date}
              onChange={e => setForm(p => ({ ...p, absence_date: e.target.value }))}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Reason</label>
            <select
              value={form.reason}
              onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-orange-400 appearance-none bg-white"
            >
              <option value="">Select reason...</option>
              {ABSENCE_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          {/* Substitute coach */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">
              Substitute Coach <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <select
              value={form.substitute_coach_id}
              onChange={e => setForm(p => ({ ...p, substitute_coach_id: e.target.value }))}
              className="w-full p-3 border border-gray-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-orange-400 appearance-none bg-white"
            >
              <option value="">— No substitute assigned —</option>
              {substituteCoaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {!form.substitute_coach_id && (
              <p className="text-xs text-amber-600 font-medium mt-1.5 flex items-center gap-1.5">
                <AlertCircle size={11} /> An alert will be sent to Admin — no substitute assigned
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Notes</label>
            <textarea rows={2} placeholder="Additional notes..."
              className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none outline-none focus:ring-2 focus:ring-orange-400"
              value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
            />
          </div>

          {/* Notify toggle */}
          <label className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl cursor-pointer hover:bg-blue-100 transition-colors">
            <div className="relative">
              <input type="checkbox" className="sr-only"
                checked={form.notify_students}
                onChange={e => setForm(p => ({ ...p, notify_students: e.target.checked }))}
              />
              <div className={`w-10 h-5 rounded-full transition-colors ${form.notify_students ? 'bg-blue-600' : 'bg-gray-300'}`} />
              <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.notify_students ? 'translate-x-5' : ''}`} />
            </div>
            <div>
              <p className="text-sm font-bold text-blue-700 flex items-center gap-1.5">
                <Bell size={12} /> Notify students via WhatsApp
              </p>
              <p className="text-xs text-blue-500">Sends absence notice to all students in this coach's batches</p>
            </div>
          </label>

          {/* Summary preview */}
          {absentCoach && (
            <div className="p-4 bg-orange-50 border border-orange-100 rounded-2xl">
              <p className="text-xs font-bold text-orange-700 uppercase tracking-wider mb-2">Absence Summary</p>
              <div className="space-y-1 text-sm text-orange-800">
                <p><strong>Coach:</strong> {absentCoach.name}</p>
                <p><strong>Date:</strong> {new Date(form.absence_date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                {form.reason && <p><strong>Reason:</strong> {form.reason}</p>}
                {form.substitute_coach_id && (
                  <p><strong>Substitute:</strong> {coaches.find(c => c.id === form.substitute_coach_id)?.name}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 pb-5 flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-3 bg-orange-600 text-white rounded-xl text-sm font-bold hover:bg-orange-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            {loading ? 'Recording...' : 'Record Absence'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CoachAbsenceModal;
