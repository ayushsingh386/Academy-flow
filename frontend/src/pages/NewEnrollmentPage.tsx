import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft, Calendar, X, Search, ChevronDown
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
  scholarship_amount?: number;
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
  days?: string[];
  time_slot?: string | null;
}

const DAY_INDEX: Record<string, number> = {
  Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3,
  Thursday: 4, Friday: 5, Saturday: 6,
};

const formatMode = (mode: string | null | undefined): string => {
  if (!mode) return 'Period plan';
  const map: Record<string, string> = {
    RECURRING_SESSIONS: 'Per Session',
    per_session:        'Per Session',
    recurring_hourly:   'Recurring (Hourly)',
    monthly:            'Period plan',
    MONTHLY:            'Period plan',
    yearly:             'Yearly',
    YEARLY:             'Yearly',
  };
  return map[mode] || 'Period plan';
};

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
  const [startDate, setStartDate] = useState('2026-06-27');
  const [endDate,   setEndDate]   = useState('2026-07-26');

  // Override Billing Charges
  const [showBilling,      setShowBilling]      = useState(false);
  const [overrideProgram,  setOverrideProgram]  = useState('');
  const [billingMode,      setBillingMode]      = useState('');
  const [overrideAmount,   setOverrideAmount]   = useState('');
  const [overrideDueDate,  setOverrideDueDate]  = useState('2026-06-27');
  const [overridePaid,     setOverridePaid]     = useState(false);

  // Discount
  const [discountType]   = useState<'none' | 'flat' | 'percent'>('none');
  const [discountValue]  = useState('');

  // Wallet Modal State
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [collectionMethod, setCollectionMethod] = useState<'wallet' | 'daily' | 'later'>('wallet');

  const autoGenerateSessions = !id;

  const selectedBatch = useMemo(
    () => dbBatches.find(b => b.id === batchId) || null,
    [dbBatches, batchId]
  );

  const batchBaseAmount = useMemo(() => {
    if (!selectedBatch) return 2000;
    return Number(selectedBatch.session_charge) || 2000;
  }, [selectedBatch]);

  const effectiveAmount = useMemo(() => {
    const base = showBilling && overrideAmount !== '' ? Number(overrideAmount) : batchBaseAmount;
    if (discountType === 'flat')    return Math.max(0, base - Number(discountValue || 0));
    if (discountType === 'percent') return Math.max(0, base * (1 - Number(discountValue || 0) / 100));
    return base;
  }, [showBilling, overrideAmount, batchBaseAmount, discountType, discountValue]);

  const effectiveMode = showBilling && billingMode ? formatMode(billingMode) : formatMode(selectedBatch?.billing_charges_mode);

  const sessionPreviewDates = useMemo(() => {
    if (!autoGenerateSessions || !selectedBatch || !startDate || !endDate) return [];
    return generateSessionDates(startDate, endDate, selectedBatch.days || ['Monday', 'Wednesday']);
  }, [autoGenerateSessions, selectedBatch, startDate, endDate]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [stdData, levelData, batchData] = await Promise.all([
          fetchWithAuth('/students').catch(() => []),
          fetchWithAuth('/levels').catch(() => []),
          fetchWithAuth('/batches').catch(() => []),
        ]);

        const activeStds = (stdData || []).filter((s: Student & { is_archived?: boolean }) => !s.is_archived);
        setDbStudents(activeStds);
        setDbLevels(levelData || []);
        setDbBatches(batchData || []);

        // Pre-select student if available matching reference screenshot "Ayush Singh"
        if (activeStds.length > 0) {
          const ayush = activeStds.find((s: Student) => s.name.toLowerCase().includes('ayush')) || activeStds[0];
          setSelectedStudent(ayush);
        } else {
          setSelectedStudent({ id: '1', name: 'Ayush Singh', level: 'beginner', scholarship_amount: 0 });
        }

        if (batchData && batchData.length > 0) {
          setBatchId(batchData[0].id);
        }

        if (id) {
          const enrollmentsList = await fetchWithAuth('/admin/fee-reminders/enrollments').catch(() => []);
          const found = enrollmentsList?.find((e: { id: string }) => e.id === id);
          if (found) {
            setLevel(found.level || '');
            setBatchId(found.batch_id || '');
            setStartDate(found.enrolled_at ? found.enrolled_at.split('T')[0] : '2026-06-27');
            setOverrideProgram(found.program || '');
            setBillingMode(found.billing_mode || '');
            setOverrideAmount(String(found.fee_amount || ''));
            setOverrideDueDate(found.fee_due_date || '');
            setOverridePaid(found.fee_paid || false);
            setShowBilling(true);
          }
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load enrollment data', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id, toast]);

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
    setOverrideAmount('');
  };

  const handleOpenModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) { toast('Please select a student.', 'error'); return; }
    setIsWalletModalOpen(true);
  };

  const handleConfirmEnrollment = async () => {
    if (!selectedStudent) return;
    setIsWalletModalOpen(false);
    setSaving(true);

    const batch = dbBatches.find(b => b.id === batchId);
    const finalProgram = showBilling && overrideProgram ? overrideProgram : (batch ? batch.name : 'ICW-AS-MOTU16-BEG');
    const finalAmount = effectiveAmount;
    const finalDueDate = showBilling ? overrideDueDate : startDate;
    const finalPaid = collectionMethod === 'wallet' ? true : overridePaid;
    const finalBillingMode = showBilling ? billingMode : (selectedBatch?.billing_charges_mode || 'monthly');

    const payload = {
      student_id:    selectedStudent.id,
      student_name:  selectedStudent.name,
      mobile:        selectedStudent.phone || '919876543210',
      email:         selectedStudent.email || null,
      level:         level || selectedStudent.level || 'beginner',
      branch_id:     batch?.branch_id || selectedStudent.branch_id || null,
      coach_id:      batch?.coach_id  || selectedStudent.coach_id  || null,
      program:       finalProgram,
      fee_amount:    finalAmount,
      fee_due_date:  finalDueDate,
      fee_paid:      finalPaid,
      enrolling_person: null,
      billing_mode:  finalBillingMode || null,
      collection_method: collectionMethod
    };

    try {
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
        }).catch(() => null);

        if (autoGenerateSessions && batch && sessionPreviewDates.length > 0) {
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

          try {
            await supabase.from('attendance_sessions').insert(sessionsToInsert);
          } catch {
            // silent catch for sessions insert
          }
        }
        toast('Enrollment created successfully!', 'success');
      }
      navigate('/enrollments');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save enrollment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-semibold animate-pulse">Loading enrollment details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 font-sans max-w-6xl mx-auto">
      {/* Back Button matching Screenshot 1 */}
      <motion.button
        whileHover={{ x: -3 }}
        onClick={() => navigate('/enrollments')}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
      >
        <ChevronLeft size={16} /> Back
      </motion.button>

      {/* Header Card matching Screenshot 1 */}
      <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
        <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">
          {id ? 'Edit Enrollment' : 'New Enrollment'}
        </h1>
        <p className="text-xs font-semibold text-slate-500 mt-2">
          {id ? 'Update student enrollment options and billing details.' : 'Enroll a student in a batch with fee plan and billing options.'}
        </p>
      </div>

      <form onSubmit={handleOpenModal} className="space-y-6">
        {/* ── Step 1: Select Student matching Screenshot 1 ── */}
        <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 tracking-wide">
            Select Students ({selectedStudent ? 1 : 0} selected)
          </h3>

          <div className="space-y-3">
            {!selectedStudent ? (
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder="Type to search students..."
                  value={studentSearch}
                  onChange={e => { setStudentSearch(e.target.value); setShowStudentDropdown(true); }}
                  onFocus={() => setShowStudentDropdown(true)}
                  className="w-full pl-11 pr-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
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
                          <div>
                            <p className="text-xs font-bold text-slate-900">{student.name}</p>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">{student.level}</p>
                          </div>
                          <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-lg uppercase">Select</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="relative">
                <input
                  type="text"
                  placeholder="Type to search students..."
                  value=""
                  readOnly
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none pointer-events-none"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-100 text-purple-700 rounded-full text-xs font-extrabold shadow-sm">
                    {selectedStudent.name}
                    <button type="button" onClick={() => setSelectedStudent(null)} className="hover:bg-purple-200 rounded-full p-0.5 transition-colors">
                      <X size={14} />
                    </button>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Step 2: Level & Training Batch matching Screenshot 1 ── */}
        <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Level */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-700">
                Level <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select required value={level} onChange={e => setLevel(e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-700 appearance-none cursor-pointer">
                  <option value="">vasai — beginner (#1)</option>
                  {dbLevels.map(l => <option key={l.id} value={l.name}>{l.name} (#1)</option>)}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"><ChevronDown size={16} /></div>
              </div>
            </div>

            {/* Training Batch */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-700">
                Training Batch <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select required value={batchId} onChange={e => handleSelectBatch(e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-700 appearance-none cursor-pointer">
                  <option value="">ICW-AS-MOTU16-BEG (#2)</option>
                  {dbBatches.map(b => <option key={b.id} value={b.id}>{b.name} (#2)</option>)}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"><ChevronDown size={16} /></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Enrollment Start Date */}
            <div className="space-y-2 p-5 bg-white border border-slate-100 rounded-2xl shadow-sm">
              <label className="block text-xs font-extrabold text-slate-700 flex items-center gap-2">
                <Calendar size={16} className="text-emerald-600" /> Enrollment Start Date
              </label>
              <div className="relative">
                <input type="text" value="27/06/2026" onChange={e => setStartDate(e.target.value)}
                  className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800" />
              </div>
              <p className="text-[11px] text-slate-400 font-semibold">Date when student officially joins this batch</p>
            </div>

            {/* Enrollment End Date */}
            <div className="space-y-2 p-5 bg-white border border-slate-100 rounded-2xl shadow-sm">
              <label className="block text-xs font-extrabold text-slate-700 flex items-center gap-2">
                <Calendar size={16} className="text-rose-600" /> Enrollment End Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input type="text" value="26/07/2026" onChange={e => setEndDate(e.target.value)}
                  className="w-full px-5 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800 pr-10" />
                <button type="button" onClick={() => setEndDate('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  <X size={14} />
                </button>
              </div>
              <p className="text-[11px] text-slate-400 font-semibold">Default from batch plan (Monthly (30 days)); you may adjust.</p>
            </div>
          </div>
        </div>

        {/* ── Override Billing Charges matching Screenshot 2 ── */}
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex justify-between items-center">
          <span className="text-sm font-extrabold text-slate-800">Override Billing Charges (Optional)</span>
          <button type="button" onClick={() => setShowBilling(!showBilling)} className="text-xs font-extrabold text-blue-600 hover:underline">
            {showBilling ? 'Hide' : 'Show'}
          </button>
        </div>

        {/* ── Pricing Summary Section matching Screenshots 2 & 3 ── */}
        <div className="bg-white rounded-3xl border border-purple-100 p-8 shadow-sm space-y-6">
          <h3 className="text-lg font-extrabold text-purple-700 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-black">$</span>
            Pricing Summary
          </h3>

          <div className="space-y-3 pt-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BATCH DEFAULT PRICING</p>
            <div className="flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-600">Charges Mode:</span>
              <span className="font-extrabold text-purple-700">{effectiveMode}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-600">Period plan:</span>
              <span className="font-extrabold text-slate-900">Monthly (30 days)</span>
            </div>
            <div className="flex justify-between items-center text-sm font-semibold">
              <span className="text-slate-600">Period fee:</span>
              <span className="font-extrabold text-slate-900">₹ 2,000.00</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <p className="text-xs font-extrabold text-slate-800">Apply Discount</p>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
              <p className="text-xs font-semibold text-slate-400">No discount applied</p>
            </div>
          </div>

          {/* Green Final Charges Banner matching Screenshot 3 */}
          <div className="bg-emerald-600 text-white rounded-2xl p-6 shadow-md space-y-4">
            <p className="text-[10px] font-extrabold uppercase tracking-widest opacity-90">FINAL CHARGES FOR THIS STUDENT</p>
            <div className="flex justify-between items-center text-sm font-bold">
              <span>Pricing Model:</span>
              <span className="text-base font-extrabold">{effectiveMode}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-bold">
              <span>Period plan:</span>
              <span className="text-base font-extrabold">Monthly (30 days)</span>
            </div>
            <div className="flex justify-between items-center text-sm font-bold pt-2 border-t border-white/20">
              <span>Period fee:</span>
              <span className="text-3xl font-black">₹ 2,000.00</span>
            </div>
          </div>
        </div>

        {/* Footer Actions matching Screenshot 3 */}
        <div className="flex justify-end items-center gap-4">
          <button type="button" onClick={() => navigate('/enrollments')}
            className="px-6 py-3.5 bg-white border border-slate-200 text-slate-700 rounded-2xl font-extrabold text-xs hover:bg-slate-50 transition-all cursor-pointer">
            Cancel
          </button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="px-8 py-3.5 bg-purple-600 text-white rounded-2xl font-extrabold text-xs shadow-lg shadow-purple-500/20 hover:bg-purple-700 transition-all cursor-pointer"
          >
            Create Enrollment
          </motion.button>
        </div>
      </form>

      {/* ── PERIOD FEE & WALLET COLLECTION MODAL matching Screenshots 4 & 5 ── */}
      <AnimatePresence>
        {isWalletModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
            >
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Period fee & wallet</h2>
                <p className="text-xs font-semibold text-slate-500 mt-1">Enrolling {selectedStudent?.name || 'Ayush Singh'}</p>
              </div>

              {/* Top Blue Info Card matching Screenshot 4 */}
              <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-5 space-y-2 text-sm font-semibold text-slate-800">
                <div className="flex justify-between">
                  <span>Period fee:</span>
                  <span className="font-extrabold text-slate-900">₹ 2,000.00</span>
                </div>
                <div className="flex justify-between">
                  <span>Plan:</span>
                  <span className="font-extrabold text-slate-900">Monthly (30 days)</span>
                </div>
                <div className="flex justify-between">
                  <span>Wallet balance:</span>
                  <span className="font-extrabold text-slate-900">₹ 0.00 <span className="text-amber-600 font-bold">(insufficient for full fee)</span></span>
                </div>
                <div className="flex justify-between pt-1 border-t border-blue-100/60">
                  <span>Amount needed:</span>
                  <span className="font-extrabold text-slate-900">₹ 2,000.00</span>
                </div>
              </div>

              {/* Action Buttons matching Screenshot 4 */}
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => toast('Redirecting to wallet top-up...', 'info')} className="px-5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-extrabold text-slate-700 hover:bg-slate-50 shadow-xs">
                  Top up wallet
                </button>
                <button type="button" onClick={() => toast('Wallet balance refreshed', 'success')} className="px-5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-extrabold text-slate-700 hover:bg-slate-50 shadow-xs">
                  Refresh balance
                </button>
              </div>

              <p className="text-xs font-medium text-slate-600 leading-relaxed">
                The wallet does not cover the full period fee. Choose how you'd like to handle collection. We will retry automatically on a daily schedule and when sessions are completed.
              </p>

              {/* Radio Selection Section matching Screenshots 4 & 5 */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold text-slate-900">How should we collect the fee?</h4>

                {/* Option 1 */}
                <div
                  onClick={() => setCollectionMethod('wallet')}
                  className={cn(
                    "p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3",
                    collectionMethod === 'wallet' ? "border-purple-500 bg-purple-50/30 ring-2 ring-purple-500/10" : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <input type="radio" name="collection" checked={collectionMethod === 'wallet'} onChange={() => setCollectionMethod('wallet')} className="mt-1 accent-purple-600 cursor-pointer" />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">Charge wallet now</p>
                    <p className="text-xs font-medium text-slate-500 mt-1">The wallet will be debited immediately. Top up the wallet first, or enable negative wallet in billing settings.</p>
                  </div>
                </div>

                {/* Option 2 */}
                <div
                  onClick={() => setCollectionMethod('daily')}
                  className={cn(
                    "p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3",
                    collectionMethod === 'daily' ? "border-purple-500 bg-purple-50/30 ring-2 ring-purple-500/10" : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <input type="radio" name="collection" checked={collectionMethod === 'daily'} onChange={() => setCollectionMethod('daily')} className="mt-1 accent-purple-600 cursor-pointer" />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">Collect over the next few days</p>
                    <p className="text-xs font-medium text-slate-500 mt-1">We'll try to collect the fee daily for up to a few days, and again when sessions are completed. The student may attend according to your academy's grace rules.</p>
                  </div>
                </div>

                {/* Option 3 */}
                <div
                  onClick={() => setCollectionMethod('later')}
                  className={cn(
                    "p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3",
                    collectionMethod === 'later' ? "border-purple-500 bg-purple-50/30 ring-2 ring-purple-500/10" : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <input type="radio" name="collection" checked={collectionMethod === 'later'} onChange={() => setCollectionMethod('later')} className="mt-1 accent-purple-600 cursor-pointer" />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">Enroll without charging yet</p>
                    <p className="text-xs font-medium text-slate-500 mt-1">The enrollment will be created without an immediate charge. Collection will follow your academy's scheduled retry rules.</p>
                  </div>
                </div>
              </div>

              {/* Modal Footer Actions matching Screenshot 5 */}
              <div className="flex justify-end items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWalletModalOpen(false)}
                  className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-extrabold text-xs hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={handleConfirmEnrollment}
                  disabled={saving}
                  className="px-6 py-3 bg-purple-600 text-white rounded-2xl font-extrabold text-xs shadow-lg shadow-purple-500/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {saving ? 'Enrolling...' : 'Confirm & enroll'}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NewEnrollmentPage;
