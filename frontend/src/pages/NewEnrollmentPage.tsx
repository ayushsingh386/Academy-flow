import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft, User, Phone, Mail, GraduationCap,
  Users, Calendar, Wallet, CheckSquare, Square, X, Search,
  ChevronDown, Lock, AlertTriangle
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface Student {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  level: string;
  branch_id?: string | null;
  coach_id?: string | null;
}

interface Level {
  id: string;
  name: string;
}

interface Batch {
  id: string;
  name: string;
  level: string;
  coach_id?: string | null;
  branch_id?: string | null;
  billing_charges_mode?: string | null;
  session_charge?: number | null;
  carry_forward_policy?: string | null;
  days?: string[];          // e.g. ['Monday', 'Wednesday']
  time_slot?: string | null; // e.g. '10:00 - 11:00'
}



// ── Day-of-week map (full name → JS getDay() index) ─────────────────────────

const DAY_INDEX: Record<string, number> = {
  Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3,
  Thursday: 4, Friday: 5, Saturday: 6,
};

// ── helpers ──────────────────────────────────────────────────────────────────

const formatMode = (mode: string | null | undefined): string => {
  if (!mode) return 'Monthly';
  const map: Record<string, string> = {
    RECURRING_SESSIONS: 'Per Session',
    per_session:        'Per Session',
    recurring_hourly:   'Recurring (Hourly)',
    monthly:            'Monthly',
    MONTHLY:            'Monthly',
    yearly:             'Yearly',
    YEARLY:             'Yearly',
  };
  return map[mode] || mode;
};

const fmtCurrency = (v: number) =>
  '\u20b9\u00a0' + v.toLocaleString('en-IN', { minimumFractionDigits: 2 });

/**
 * Returns all dates between startDate and endDate (inclusive)
 * whose weekday matches one of the batch's `days`.
 */
function generateSessionDates(startDate: string, endDate: string, days: string[]): Date[] {
  if (!startDate || !endDate || days.length === 0) return [];
  const targetDays = days.map(d => DAY_INDEX[d] ?? -1).filter(d => d !== -1);
  const result: Date[] = [];
  const cur  = new Date(startDate + 'T00:00:00');
  const last = new Date(endDate   + 'T00:00:00');
  while (cur <= last) {
    if (targetDays.includes(cur.getDay())) {
      result.push(new Date(cur));
    }
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}


// ─────────────────────────────────────────────────────────────────────────────

const NewEnrollmentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { academy } = useAuth();

  const [dbStudents, setDbStudents] = useState<Student[]>([]);
  const [dbLevels,   setDbLevels]   = useState<Level[]>([]);
  const [dbBatches,  setDbBatches]  = useState<Batch[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);

  // Form fields
  const [selectedStudent,      setSelectedStudent]      = useState<Student | null>(null);
  const [studentSearch,        setStudentSearch]        = useState('');
  const [showStudentDropdown,  setShowStudentDropdown]  = useState(false);

  const [level,     setLevel]     = useState('');
  const [batchId,   setBatchId]   = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate,   setEndDate]   = useState('');

  // Override Billing Charges
  const [showBilling,      setShowBilling]      = useState(false);
  const [overrideProgram,  setOverrideProgram]  = useState('');
  const [billingMode,      setBillingMode]      = useState('');
  const [overrideAmount,   setOverrideAmount]   = useState('');
  const [overrideDueDate,  setOverrideDueDate]  = useState(new Date().toISOString().split('T')[0]);
  const [overridePaid,     setOverridePaid]     = useState(false);

  // Discount
  const [discountType,   setDiscountType]   = useState<'none' | 'flat' | 'percent'>('none');
  const [discountValue,  setDiscountValue]  = useState('');

  const autoGenerateSessions = !id; // on by default for new enrollments

  // ── derived: selected batch ───────────────────────────────────────────────
  const selectedBatch = useMemo(
    () => dbBatches.find(b => b.id === batchId) || null,
    [dbBatches, batchId]
  );

  // ── pricing summary ───────────────────────────────────────────────────────
  const batchBaseAmount = useMemo(() => {
    if (!selectedBatch) return 0;
    return Number(selectedBatch.session_charge) || 0;
  }, [selectedBatch]);

  const effectiveAmount = useMemo(() => {
    const base = showBilling && overrideAmount !== '' ? Number(overrideAmount) : batchBaseAmount;
    if (discountType === 'flat')    return Math.max(0, base - Number(discountValue || 0));
    if (discountType === 'percent') return Math.max(0, base * (1 - Number(discountValue || 0) / 100));
    return base;
  }, [showBilling, overrideAmount, batchBaseAmount, discountType, discountValue]);

  const effectiveMode = showBilling && billingMode ? formatMode(billingMode) : formatMode(selectedBatch?.billing_charges_mode);
  const carryForwardPolicy = selectedBatch?.carry_forward_policy || 'NOT_ALLOWED';

  // ── session preview ───────────────────────────────────────────────────────
  const sessionPreviewDates = useMemo(() => {
    if (!autoGenerateSessions || !selectedBatch || !startDate || !endDate) return [];
    return generateSessionDates(startDate, endDate, selectedBatch.days || []);
  }, [autoGenerateSessions, selectedBatch, startDate, endDate]);

  // ── data load ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [stdData, levelData, batchData] = await Promise.all([
          fetchWithAuth('/students'),
          fetchWithAuth('/levels').catch(() => []),
          fetchWithAuth('/batches'),
        ]);

        const activeStds = (stdData || []).filter((s: Student & { is_archived?: boolean }) => !s.is_archived);
        setDbStudents(activeStds);
        setDbLevels(levelData || []);
        setDbBatches(batchData || []);

        if (id) {
          const enrollmentsList = await fetchWithAuth('/admin/fee-reminders/enrollments');
          const found = enrollmentsList?.find((e: { id: string }) => e.id === id) as {
            id: string; level?: string; batch_id?: string; enrolled_at?: string;
            program?: string; billing_mode?: string; fee_amount?: number;
            fee_due_date?: string; fee_paid?: boolean; student_id?: string;
            student_name?: string; mobile?: string; email?: string;
          } | undefined;
          if (found) {
            setLevel(found.level || '');
            setBatchId(found.batch_id || '');
            setStartDate(found.enrolled_at ? found.enrolled_at.split('T')[0] : new Date().toISOString().split('T')[0]);
            setOverrideProgram(found.program || '');
            setBillingMode(found.billing_mode || '');
            setOverrideAmount(String(found.fee_amount || ''));
            setOverrideDueDate(found.fee_due_date || '');
            setOverridePaid(found.fee_paid || false);
            setShowBilling(true);

            const matchedStudent = activeStds.find((s: Student) => s.id === found.student_id);
            if (matchedStudent) {
              setSelectedStudent(matchedStudent);
            } else if (found.student_id) {
              setSelectedStudent({
                id: found.student_id,
                name: found.student_name || '',
                phone: found.mobile,
                email: found.email || undefined,
                level: found.level || '',
              });
            }
          } else {
            toast('Enrollment not found.', 'error');
            navigate('/enrollments');
          }
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load enrollment data', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id, navigate, toast]);

  // ── student search ────────────────────────────────────────────────────────
  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return dbStudents;
    const lower = studentSearch.toLowerCase();
    return dbStudents.filter(s => s.name.toLowerCase().includes(lower));
  }, [dbStudents, studentSearch]);

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setLevel(student.level || '');
    setStudentSearch('');
    setShowStudentDropdown(false);
  };

  const handleSelectBatch = (selectedBatchId: string) => {
    setBatchId(selectedBatchId);
    const batch = dbBatches.find(b => b.id === selectedBatchId);
    if (batch?.level) setLevel(batch.level);
    // reset override amount when batch changes
    setOverrideAmount('');
  };

  // ── submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) { toast('Please select a student.', 'error'); return; }
    if (autoGenerateSessions && !endDate) {
      toast('Please set an Enrollment End Date to auto-generate sessions.', 'error');
      return;
    }

    const batch = dbBatches.find(b => b.id === batchId);
    const finalProgram    = showBilling && overrideProgram ? overrideProgram : (batch ? batch.name : 'Training Batch');
    const finalAmount     = effectiveAmount;
    const finalDueDate    = showBilling ? overrideDueDate : startDate;
    const finalPaid       = showBilling ? overridePaid : false;
    const finalBillingMode = showBilling ? billingMode : (selectedBatch?.billing_charges_mode || '');

    const payload = {
      student_id:    selectedStudent.id,
      student_name:  selectedStudent.name,
      mobile:        selectedStudent.phone || '919876543210',
      email:         selectedStudent.email || null,
      level:         level || selectedStudent.level || '',
      branch_id:     batch?.branch_id || selectedStudent.branch_id || null,
      coach_id:      batch?.coach_id  || selectedStudent.coach_id  || null,
      program:       finalProgram,
      fee_amount:    finalAmount,
      fee_due_date:  finalDueDate,
      fee_paid:      finalPaid,
      enrolling_person: null,
      billing_mode:  finalBillingMode || null,
    };

    if (!payload.student_name || !payload.mobile || !payload.program || !payload.fee_amount || !payload.fee_due_date) {
      toast('Please fill in all required fields. Ensure student contact details exist.', 'error');
      return;
    }

    try {
      setSaving(true);
      if (id) {
        await fetchWithAuth(`/admin/fee-reminders/enrollments/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Enrollment updated successfully.', 'success');
      } else {
        await fetchWithAuth('/admin/fee-reminders/enrollments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        // ── Auto-generate attendance sessions ───────────────────────────────
        if (autoGenerateSessions && batch && sessionPreviewDates.length > 0) {
          // Parse time_slot "HH:mm - HH:mm"
          const timeParts = (batch.time_slot || '').split(' - ');
          const slotStart = timeParts[0]?.trim() || '10:00';
          const slotEnd   = timeParts[1]?.trim() || '11:00';

          const sessionsToInsert = sessionPreviewDates.map((date, i) => {
            const dateStr = date.toISOString().split('T')[0];
            return {
              academy_id:  academy?.id,
              batch_id:    batch.id,
              coach_id:    batch.coach_id || null,
              topic:       `Session ${i + 1}`,
              session_pin: Math.floor(100000 + Math.random() * 900000).toString(),
              is_active:   false,
              status:      'PENDING',
              started_at:  new Date(`${dateStr}T${slotStart}:00`).toISOString(),
              expires_at:  new Date(`${dateStr}T${slotEnd}:00`).toISOString(),
            };
          });

          const { error: sessError } = await supabase
            .from('attendance_sessions')
            .insert(sessionsToInsert);

          if (sessError) {
            toast(`Enrollment created but sessions failed: ${sessError.message}`, 'error');
          } else {
            toast(`Enrollment created! ${sessionsToInsert.length} sessions scheduled.`, 'success');
          }
        } else {
          toast('Enrollment created successfully.', 'success');
        }
      }
      navigate('/enrollments');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save enrollment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── loading state ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-semibold animate-pulse">Loading enrollment details...</p>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12">
      {/* Back */}
      <button
        onClick={() => navigate('/enrollments')}
        className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all"
      >
        <ChevronLeft size={16} /> Back
      </button>

      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary">
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-primary tracking-tight">
            {id ? 'Edit Enrollment' : 'New Enrollment'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            {id ? 'Update student enrollment options and billing details.' : 'Enroll a student in a batch with fee plan and billing options.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Step 1: Select Student ───────────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 sm:p-8 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 tracking-wide flex items-center gap-2">
            <User size={16} className="text-primary" />
            Select Student ({selectedStudent ? 1 : 0} selected)
          </h3>

          {selectedStudent ? (
            <div className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-2xl animate-in zoom-in-95">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-base shadow-md">
                  {selectedStudent.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{selectedStudent.name}</p>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 font-medium">
                    {selectedStudent.phone && <span className="flex items-center gap-1"><Phone size={10} /> +{selectedStudent.phone}</span>}
                    {selectedStudent.email && <span className="flex items-center gap-1"><Mail size={10} /> {selectedStudent.email}</span>}
                  </div>
                </div>
              </div>
              {!id && (
                <button type="button" onClick={() => setSelectedStudent(null)}
                  className="p-1.5 hover:bg-primary/10 rounded-xl text-primary transition-colors">
                  <X size={18} />
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                <input
                  type="text"
                  placeholder="Type to search students..."
                  value={studentSearch}
                  onChange={e => { setStudentSearch(e.target.value); setShowStudentDropdown(true); }}
                  onFocus={() => setShowStudentDropdown(true)}
                  className="w-full pl-11 pr-5 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>
              {showStudentDropdown && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowStudentDropdown(false)} />
                  <div className="absolute left-0 right-0 mt-2 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-2 divide-y divide-slate-50">
                    {filteredStudents.length === 0 ? (
                      <div className="p-4 text-center text-xs font-semibold text-slate-400">No active students found.</div>
                    ) : filteredStudents.map(student => (
                      <button key={student.id} type="button"
                        onClick={() => handleSelectStudent(student)}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-600">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">{student.name}</p>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">{student.level}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-primary bg-primary/5 border border-primary/20 px-2 py-0.5 rounded-lg uppercase tracking-wider">Select</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* ── Step 2: Course & Batch ───────────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Level */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                Level <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <GraduationCap className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <select required value={level} onChange={e => setLevel(e.target.value)}
                  className="w-full pl-11 pr-5 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all text-slate-700 appearance-none cursor-pointer">
                  <option value="">Select Level...</option>
                  {dbLevels.length > 0
                    ? dbLevels.map(l => <option key={l.id} value={l.name}>{l.name}</option>)
                    : ['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master']
                        .map(l => <option key={l} value={l}>{l}</option>)
                  }
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"><ChevronDown size={14} /></div>
              </div>
            </div>

            {/* Training Batch */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                Training Batch <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <select required value={batchId} onChange={e => handleSelectBatch(e.target.value)}
                  className="w-full pl-11 pr-5 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all text-slate-700 appearance-none cursor-pointer">
                  <option value="">Select Batch...</option>
                  {dbBatches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"><ChevronDown size={14} /></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Start Date */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enrollment Start Date</label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input type="date" required value={startDate} onChange={e => setStartDate(e.target.value)}
                  className="w-full pl-11 pr-5 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all text-slate-700 font-mono" />
              </div>
              <p className="text-[10px] text-slate-400 font-semibold ml-1">Date when student officially joins this batch</p>
            </div>

            {/* End Date */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enrollment End Date (Optional)</label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                  className="w-full pl-11 pr-5 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all text-slate-700 font-mono" />
              </div>
              <p className="text-[10px] text-slate-400 font-semibold ml-1">Leave blank for open-ended enrollment</p>
            </div>
          </div>
        </div>

        {/* ── Session Carry Forward Policy ─────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 sm:p-8 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 tracking-wide">Session Carry Forward Policy</h3>

          {/* Batch policy banner */}
          <div className={cn(
            'flex items-start gap-3 p-4 rounded-2xl border',
            carryForwardPolicy === 'NOT_ALLOWED'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          )}>
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">
                Batch Policy: Carry Forward {carryForwardPolicy === 'NOT_ALLOWED' ? 'Disabled for All' : 'Enabled for All'}
              </p>
              <p className="text-xs font-semibold mt-0.5 opacity-80">
                {carryForwardPolicy === 'NOT_ALLOWED'
                  ? "If a student is absent, they are still charged — the session fee is deducted from their wallet."
                  : "If a student is absent, their session is carried forward to the next cycle."}
              </p>
            </div>
          </div>

          {/* Controlled at batch level note */}
          <div className="flex items-start gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 text-slate-700">
            <Lock size={15} className="shrink-0 mt-0.5 text-slate-400" />
            <div>
              <p className="text-sm font-bold">Carry forward is controlled at batch level</p>
              <p className="text-xs font-semibold mt-0.5 text-slate-500">
                Carry forward for this batch is the same for all students and is managed on the batch settings.
              </p>
            </div>
          </div>
        </div>

        {/* ── Override Billing Charges ─────────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 overflow-hidden">
          <button type="button" onClick={() => setShowBilling(!showBilling)}
            className="w-full px-6 sm:px-8 py-5 flex items-center justify-between hover:bg-slate-50/50 transition-colors border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Wallet size={16} className="text-primary" />
              <span className="text-sm font-extrabold text-slate-900 tracking-wide">Override Billing Charges (Optional)</span>
            </div>
            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest hover:text-blue-700 transition-colors">
              {showBilling ? 'Hide' : 'Show'}
            </span>
          </button>

          {showBilling && (
            <div className="p-6 sm:p-8 space-y-6 bg-white animate-in slide-in-from-top-4 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Billing Mode */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enrollment Billing Mode</label>
                  <div className="relative">
                    <select value={billingMode} onChange={e => setBillingMode(e.target.value)}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all text-slate-700 appearance-none cursor-pointer">
                      <option value="">Use Batch Default</option>
                      <option value="per_session">Per Session</option>
                      <option value="recurring_hourly">Recurring (Hourly)</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"><ChevronDown size={14} /></div>
                  </div>
                </div>

                {/* Program */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Program / Course Name</label>
                  <input type="text" placeholder="Defaults to Batch Name"
                    value={overrideProgram} onChange={e => setOverrideProgram(e.target.value)}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Fee Amount Override */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                    Fee Amount Override (₹)
                  </label>
                  <input type="number" min="0" placeholder={`Batch default: ₹${batchBaseAmount.toLocaleString('en-IN')}`}
                    value={overrideAmount} onChange={e => setOverrideAmount(e.target.value)}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all" />
                </div>

                {/* Fee Due Date */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                    Fee Due Date <span className="text-rose-500">*</span>
                  </label>
                  <input type="date" value={overrideDueDate} onChange={e => setOverrideDueDate(e.target.value)}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all font-mono" />
                </div>
              </div>

              {/* Mark paid */}
              <button type="button" onClick={() => setOverridePaid(!overridePaid)}
                className="flex items-center gap-3 hover:opacity-85 transition-opacity py-2">
                {overridePaid
                  ? <CheckSquare size={20} className="text-primary fill-primary/5" />
                  : <Square size={20} className="text-slate-300" />}
                <span className="text-xs font-bold text-slate-700 select-none">Mark enrollment fee as Paid immediately</span>
              </button>
            </div>
          )}
        </div>

        {/* ── Pricing Summary ──────────────────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 overflow-hidden">
          {/* Purple header */}
          <div className="px-6 py-4 bg-violet-50 border-b border-violet-100 flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-violet-100 border border-violet-200 flex items-center justify-center">
              <span className="text-violet-600 font-black text-sm">$</span>
            </div>
            <h3 className="text-base font-extrabold text-violet-700 tracking-tight">Pricing Summary</h3>
          </div>

          <div className="p-6 space-y-5">
            {/* Batch Default Pricing */}
            <div className="space-y-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BATCH DEFAULT PRICING</p>
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-slate-600">Charges Mode:</span>
                <span className="text-sm font-extrabold text-violet-700">{effectiveMode}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-semibold text-slate-600">
                  {effectiveMode === 'Per Session' ? 'Per Session:' : effectiveMode === 'Recurring (Hourly)' ? 'Hourly Rate:' : `${effectiveMode}:`}
                </span>
                <span className="text-sm font-extrabold text-slate-900">{fmtCurrency(batchBaseAmount)}</span>
              </div>
            </div>

            <div className="h-px bg-slate-100" />

            {/* Apply Discount */}
            <div className="space-y-3">
              <p className="text-sm font-bold text-slate-700">Apply Discount</p>
              <div className="grid grid-cols-3 gap-3">
                {(['none', 'flat', 'percent'] as const).map(t => (
                  <button key={t} type="button"
                    onClick={() => { setDiscountType(t); if (t === 'none') setDiscountValue(''); }}
                    className={cn(
                      'px-3 py-2 border rounded-xl text-xs font-bold transition-all',
                      discountType === t
                        ? 'bg-violet-600 border-violet-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    )}>
                    {t === 'none' ? 'No Discount' : t === 'flat' ? 'Flat (₹)' : 'Percent (%)'}
                  </button>
                ))}
              </div>
              {discountType !== 'none' && (
                <input
                  type="number" min="0"
                  placeholder={discountType === 'flat' ? 'Enter discount amount (₹)' : 'Enter discount % (e.g. 10)'}
                  value={discountValue}
                  onChange={e => setDiscountValue(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-50 transition-all"
                />
              )}
              {discountType === 'none' && (
                <div className="px-4 py-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-xs font-semibold text-slate-400 italic">No discount applied</p>
                </div>
              )}
            </div>

            {/* Final Charges */}
            <div className="rounded-2xl bg-[#22c55e] overflow-hidden">
              <div className="px-5 py-3 bg-black/10">
                <p className="text-[10px] font-bold text-white/90 uppercase tracking-widest">FINAL CHARGES FOR THIS STUDENT</p>
              </div>
              <div className="px-5 py-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-white/90">Pricing Model:</span>
                  <span className="text-sm font-extrabold text-white">{effectiveMode}</span>
                </div>
                {discountType !== 'none' && discountValue && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-white/80">Discount Applied:</span>
                    <span className="text-sm font-extrabold text-white">
                      {discountType === 'flat' ? `- ${fmtCurrency(Number(discountValue))}` : `- ${discountValue}%`}
                    </span>
                  </div>
                )}
                <div className="h-px bg-white/20" />
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-white/90">
                    {effectiveMode === 'Per Session' ? 'Per Session Fee:' : effectiveMode === 'Recurring (Hourly)' ? 'Hourly Fee:' : `${effectiveMode} Fee:`}
                  </span>
                  <span className="text-2xl font-black text-white">{fmtCurrency(effectiveAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer Actions ───────────────────────────────────────────────── */}
        <div className="flex justify-end items-center gap-4">
          <button type="button" onClick={() => navigate('/enrollments')}
            className="px-6 py-3.5 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-50 transition-all">
            Cancel
          </button>
          <button type="submit" disabled={saving}
            className="px-8 py-3.5 bg-primary text-white rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-95 shadow-xl shadow-primary/10">
            {saving ? 'Saving...' : id ? 'Save Changes' : 'Create Enrollment'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default NewEnrollmentPage;
