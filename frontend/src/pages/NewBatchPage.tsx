import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { ChevronLeft, Check, X, Clock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface Branch {
  id: string;
  name: string;
}

interface Level {
  id: string;
  name: string;
  branch_id: string | null;
}

interface Coach {
  id: string;
  name: string;
}

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_LABELS: Record<string, string> = {
  Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu',
  Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun'
};

// Generate 15-minute interval time slots
const TIME_SLOTS: string[] = [];
for (let h = 0; h < 24; h++) {
  for (let m = 0; m < 60; m += 15) {
    TIME_SLOTS.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
  }
}

/* ─── Inline Time Picker ──────────────────────────────────── */
interface TimePickerProps {
  value: string;
  onChange: (val: string) => void;
  label: string;
  placeholder?: string;
}

const TimePicker: React.FC<TimePickerProps> = ({ value, onChange, label, placeholder = 'Select time' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (open && listRef.current && value) {
      const idx = TIME_SLOTS.indexOf(value);
      if (idx >= 0) listRef.current.scrollTop = Math.max(0, idx * 32 - 64);
    }
  }, [open, value]);

  return (
    <div className="space-y-1.5" ref={ref}>
      <label className="text-xs font-bold text-slate-700 tracking-wide">{label}</label>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full px-3.5 py-2.5 bg-white border rounded-xl text-sm font-semibold outline-none transition-all cursor-pointer text-left flex items-center justify-between gap-2 ${
          open ? 'border-primary/40 ring-2 ring-primary/10' : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        <span className={value ? 'text-slate-900' : 'text-slate-400'}>{value || placeholder}</span>
        <Clock size={13} className="text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="relative z-30">
          <div className="absolute top-0 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">24-Hour · 15-Min Intervals</p>
            </div>
            <div ref={listRef} className="max-h-44 overflow-y-auto custom-scrollbar">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => { onChange(slot); setOpen(false); }}
                  className={`w-full text-left px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                    slot === value ? 'bg-primary/10 text-primary' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
            <div className="flex gap-2 px-2.5 py-2 border-t border-slate-100">
              <button type="button" onClick={() => setOpen(false)} className="flex-1 py-1.5 bg-primary text-white rounded-lg text-[11px] font-bold hover:bg-primary/90 cursor-pointer">Done</button>
              <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="flex-1 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-bold hover:bg-slate-200 cursor-pointer">Clear</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Main Page ─────────────────────────────────────────────── */
const NewBatchPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const { toast } = useToast();
  const { academy } = useAuth();

  const [name, setName] = useState('');
  const [branchId, setBranchId] = useState('');
  const [level, setLevel] = useState('');
  const [coachId, setCoachId] = useState('');
  const [capacity, setCapacity] = useState(10);
  const [mode, setMode] = useState<'ONLINE' | 'OFFLINE' | 'ANY'>('ANY');
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  const [billingChargesMode, setBillingChargesMode] = useState('RECURRING_SESSIONS');
  const [sessionCharge, setSessionCharge] = useState<number>(0);
  const [carryForwardPolicy, setCarryForwardPolicy] = useState('NOT_ALLOWED');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [levels, setLevels] = useState<Level[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    if (!academy) return;
    const loadFormData = async () => {
      try {
        setLoading(true);
        const [branchesData, levelsData, coachesData] = await Promise.all([
          fetchWithAuth('/branches?include_inactive=false'),
          fetchWithAuth('/levels?include_inactive=false'),
          fetchWithAuth('/coaches')
        ]);
        setBranches(branchesData || []);
        setLevels(levelsData || []);
        setCoaches(coachesData || []);
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load form options', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadFormData();
  }, [academy, toast]);

  useEffect(() => {
    if (!id || !academy) return;
    const loadBatch = async () => {
      try {
        const b = await fetchWithAuth(`/batches/${id}`);
        if (b) {
          setName(b.name || '');
          setBranchId(b.branch_id || '');
          setLevel(b.level || '');
          setCoachId(b.coach_id || '');
          setCapacity(b.capacity || 10);
          setMode(b.mode || 'ANY');
          setSelectedDays(b.days || []);
          if (b.time_slot) {
            const parts = b.time_slot.split(' - ');
            if (parts.length === 2) { setStartTime(parts[0]); setEndTime(parts[1]); }
            else setStartTime(b.time_slot);
          }
          setBillingChargesMode(b.billing_charges_mode || 'RECURRING_SESSIONS');
          setSessionCharge(Number(b.session_charge) || 0);
          setCarryForwardPolicy(b.carry_forward_policy || 'NOT_ALLOWED');
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load batch details', 'error');
      }
    };
    loadBatch();
  }, [id, academy, toast]);

  useEffect(() => { if (!isEditMode) setLevel(''); }, [branchId, isEditMode]);

  useEffect(() => {
    if (!showSuccessModal) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate('/batches'); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [showSuccessModal, navigate]);

  const handleDayToggle = (day: string) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast('Batch name is required', 'error'); return; }
    if (!branchId) { toast('Branch is required', 'error'); return; }
    if (!level) { toast('Level is required', 'error'); return; }
    if (selectedDays.length === 0) { toast('Select at least one day', 'error'); return; }

    try {
      setSaving(true);
      const timeSlot = startTime && endTime ? `${startTime} - ${endTime}` : startTime || '';
      const payload = {
        name, branch_id: branchId, level, coach_id: coachId || null, capacity, mode,
        days: selectedDays, time_slot: timeSlot,
        billing_charges_mode: billingChargesMode, session_charge: sessionCharge,
        carry_forward_policy: carryForwardPolicy
      };

      if (isEditMode) {
        await fetchWithAuth(`/batches/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await fetchWithAuth('/batches', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowSuccessModal(true);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save batch', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredLevels = levels.filter(l => !branchId || l.branch_id === branchId);

  const CARRY_FORWARD_OPTIONS = [
    { key: 'CARRY_FORWARD', title: 'Allowed for All Students', desc: 'Absent students are not charged — session credits carry forward for future use.' },
    { key: 'NOT_ALLOWED', title: 'Not Allowed for Any Student', desc: 'Absent students are still charged — session fees are deducted from their wallet.' },
    { key: 'ENROLLMENT_LEVEL', title: 'Decide at Enrollment Level', desc: 'Choose carry forward individually when enrolling each student.' }
  ];

  /* ─── Field styling helpers ─── */
  const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400";
  const selectCls = `${inputCls} cursor-pointer`;
  const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Back */}
      <button onClick={() => navigate('/batches')} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-primary p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-primary tracking-tight">{isEditMode ? 'Edit Batch' : 'Add New Batch'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">{isEditMode ? 'Update scheduling and pricing rules.' : 'Create a batch, assign coaches, and configure billing.'}</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-12 text-center">
          <Loader2 size={28} className="animate-spin text-primary mx-auto mb-3" />
          <p className="text-slate-500 font-semibold text-sm">Loading options...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">

          {/* ── General + Schedule (single card) ── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">

            {/* Row 1: Branch · Level · Coach (3 cols) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Branch for Batch <span className="text-rose-500">*</span></label>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={selectCls}>
                  <option value="">Select...</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Level <span className="text-rose-500">*</span></label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} disabled={!branchId} className={`${selectCls} disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed`}>
                  {!branchId ? <option value="">Select branch first</option> : (
                    <>
                      <option value="">Select...</option>
                      {filteredLevels.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
                    </>
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Assigned Coach <span className="text-rose-500">*</span></label>
                <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className={selectCls}>
                  <option value="">Select...</option>
                  {coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>

            {/* Row 2: Name · Mode · Session Days (3 cols) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Batch Name <span className="text-rose-500">*</span></label>
                <input type="text" placeholder="e.g. Intermediate Champions" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Batch Session Mode <span className="text-rose-500">*</span></label>
                <select value={mode} onChange={(e) => setMode(e.target.value as 'ONLINE' | 'OFFLINE' | 'ANY')} className={`${selectCls} uppercase`}>
                  <option value="ANY">Any</option>
                  <option value="ONLINE">Online</option>
                  <option value="OFFLINE">Offline</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Session Days <span className="text-rose-500">*</span></label>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {DAYS_OF_WEEK.map((day) => {
                    const sel = selectedDays.includes(day);
                    return (
                      <button type="button" key={day} onClick={() => handleDayToggle(day)}
                        className={`px-3 py-1.5 border rounded-lg text-xs font-bold transition-all cursor-pointer select-none ${
                          sel ? 'bg-primary border-primary text-white shadow-sm shadow-primary/20' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {DAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 font-medium">Select at least one day</p>
              </div>
            </div>

            {/* Row 3: Start Time · End Time (2 cols) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TimePicker value={startTime} onChange={setStartTime} label="Default Start (HH:mm)" placeholder="Select start time" />
              <TimePicker value={endTime} onChange={setEndTime} label="Default End (HH:mm)" placeholder="Select end time" />
            </div>
          </div>

          {/* ── Billing Configuration ── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">
            <h2 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2.5 uppercase tracking-widest">
              Billing Configuration
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Billing Charges Mode <span className="text-rose-500">*</span></label>
                <select value={billingChargesMode} onChange={(e) => setBillingChargesMode(e.target.value)} className={`${selectCls} uppercase`}>
                  <option value="RECURRING_SESSIONS">Recurring Sessions</option>
                  <option value="MONTHLY_FLAT">Monthly Flat</option>
                  <option value="PER_SESSION">Per Session</option>
                </select>
                <p className="text-[11px] text-slate-400 font-medium">Charge per session in recurring batches</p>
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Session Charge (₹) <span className="text-rose-500">*</span></label>
                <input type="number" min={0} value={sessionCharge} onChange={(e) => setSessionCharge(Number(e.target.value))} className={inputCls} placeholder="0.00" />
              </div>
            </div>

            {/* Carry Forward Policy */}
            <div className="space-y-2.5">
              <label className={labelCls}>Carry Forward Policy <span className="text-rose-500">*</span></label>
              <div className="space-y-2">
                {CARRY_FORWARD_OPTIONS.map((p) => {
                  const sel = carryForwardPolicy === p.key;
                  return (
                    <label key={p.key} className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer select-none ${
                      sel ? 'border-primary bg-primary/5' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}>
                      <div className="pt-0.5 shrink-0">
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${sel ? 'border-primary' : 'border-slate-300'}`}>
                          {sel && <div className="w-2 h-2 rounded-full bg-primary" />}
                        </div>
                      </div>
                      <input type="radio" name="cfPolicy" value={p.key} checked={sel} onChange={() => setCarryForwardPolicy(p.key)} className="sr-only" />
                      <div>
                        <p className={`text-sm font-bold leading-tight ${sel ? 'text-primary' : 'text-slate-800'}`}>{p.title}</p>
                        <p className={`text-xs font-medium leading-snug mt-0.5 ${sel ? 'text-primary/70' : 'text-slate-500'}`}>{p.desc}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-1 pb-4">
            <button type="button" onClick={() => navigate('/batches')} className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm rounded-full transition-all cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2.5 bg-primary hover:bg-primary/95 text-white font-bold text-sm rounded-full transition-all shadow-md shadow-primary/20 cursor-pointer flex items-center gap-2">
              {saving && <Loader2 size={14} className="animate-spin" />}
              {isEditMode ? 'Update Batch' : 'Create Batch'}
            </button>
          </div>
        </form>
      )}

      {/* Success Dialog */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] shadow-xl w-full max-w-md border-t-8 border-t-emerald-500 overflow-hidden relative p-6 sm:p-8 animate-in zoom-in-95 duration-200">
            <button onClick={() => navigate('/batches')} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 outline-none transition-colors cursor-pointer"><X size={18} /></button>
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 shrink-0"><Check size={22} /></div>
              <div className="space-y-1">
                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-extrabold tracking-wider rounded-full uppercase border border-emerald-200">Success</span>
                <h3 className="text-lg font-extrabold text-slate-900">{isEditMode ? 'Batch Updated!' : 'Batch Created!'}</h3>
              </div>
            </div>
            <div className="mt-5 bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 text-sm font-semibold text-emerald-800 leading-relaxed">
              {isEditMode ? `The batch "${name}" has been successfully updated.` : `The batch "${name}" has been created with ${selectedDays.length} session days.`}
            </div>
            <div className="mt-6 flex justify-end">
              <button onClick={() => navigate('/batches')} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-full transition-all shadow-md cursor-pointer">Go to Directory</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Loader2: React.FC<{ size?: number; className?: string }> = ({ size = 16, className = '' }) => (
  <svg className={`animate-spin ${className}`} style={{ width: size, height: size }} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

export default NewBatchPage;
