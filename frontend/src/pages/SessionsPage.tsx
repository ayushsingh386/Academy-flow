import React, { useState, useEffect, useCallback, useRef } from 'react';
import { format } from 'date-fns';
import { fetchWithAuth } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import {
  ArrowLeft, Plus, Search, Calendar, Clock, Users,
  CalendarDays, RefreshCw, Loader2, X, Edit3, Trash2,
  ClipboardCheck, CheckCircle, XCircle, Save, User, UserPlus
} from 'lucide-react';

// ── Interfaces ─────────────────────────────────────────────────────────────

interface Level {
  id: string;
  name: string;
  branches?: { name: string } | null;
}
interface Coach { id: string; name: string; }
interface Batch {
  id: string; name: string; level?: string; coach_id?: string;
  days?: string[]; time_slot?: string;
  billing_charges_mode?: string; session_charge?: number; carry_forward_policy?: string;
}
interface Student { id: string; name: string; level?: string; }
interface AttendanceSession {
  id: string; batch_id: string; coach_id: string | null;
  topic: string | null; session_pin: string; is_active: boolean;
  started_at: string; expires_at: string; ended_at: string | null;
  status?: string;
  batches?: { name: string } | null;
  coaches?: { name: string } | null;
}
interface ExtraSession {
  id: string; student_id: string; coach_id?: string; batch_id?: string;
  scheduled_at: string; duration_minutes: number; reason: string;
  notes?: string; status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  meeting_link?: string;
  students?: { name: string }; coaches?: { name: string }; batches?: { name: string };
}
interface UnifiedSession {
  id: string; type: 'BATCH' | 'WALK_IN' | 'INDIVIDUAL';
  name: string; date: string; timeRange: string;
  coach: string; level: string; levelId: string;
  status: string;
  batchId?: string; coachId?: string;
  raw: AttendanceSession | ExtraSession;
}
interface AttendanceRecord { [studentId: string]: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; }
interface SessionCheckin {
  id: string;
  student_id: string;
  checked_in_at: string;
}
interface ExistingAttendance {
  student_id: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  session_notes?: string;
}

// ── Time Options ────────────────────────────────────────────────────────────

const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const hour = Math.floor(i / 4);
  const minute = (i % 4) * 15;
  const hourStr = hour.toString().padStart(2, '0');
  const minStr = minute.toString().padStart(2, '0');
  const val = `${hourStr}:${minStr}`;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const label = `${displayHour}:${minStr} ${ampm}`;
  return { value: val, label };
});

// ── Status Colors ───────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  PENDING:   'bg-amber-50 text-amber-700 border-amber-200',
  ACTIVE:    'bg-emerald-50 text-emerald-700 border-emerald-100',
  ENDED:     'bg-slate-100 text-slate-600 border-slate-200',
  COMPLETED: 'bg-green-50 text-green-700 border-green-200',
  SCHEDULED: 'bg-sky-50 text-sky-700 border-sky-100',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

// ── Main Component ──────────────────────────────────────────────────────────

const SessionsPage: React.FC = () => {
  const { academy, role } = useAuth();
  const { toast } = useToast();
  const [generatingMonthly, setGeneratingMonthly] = useState(false);

  // Data lists
  const [sessions, setSessions]   = useState<UnifiedSession[]>([]);
  const [levels, setLevels]       = useState<Level[]>([]);
  const [batches, setBatches]     = useState<Batch[]>([]);
  const [coaches, setCoaches]     = useState<Coach[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);

  // Filters
  const [levelFilter, setLevelFilter]   = useState('all');
  const [batchFilter, setBatchFilter]   = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy]             = useState('newest');
  const [searchQuery, setSearchQuery]   = useState('');
  const [dateFrom, setDateFrom]         = useState('');
  const [dateTo, setDateTo]             = useState('');

  // General
  const [loading, setLoading]       = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Modal visibility
  const [isWalkinOpen, setIsWalkinOpen]         = useState(false);
  const [isIndividualOpen, setIsIndividualOpen] = useState(false);
  const [isBatchOpen, setIsBatchOpen]           = useState(false);
  const [isEditModalOpen, setIsEditModalOpen]   = useState(false);

  // Inline Mark Attendance view
  const [activeAttendance, setActiveAttendance] = useState<UnifiedSession | null>(null);
  const [attendanceBatchStudents, setAttendanceBatchStudents] = useState<Student[]>([]);
  const [sessionCheckins, setSessionCheckins] = useState<SessionCheckin[]>([]);
  const [loadingAttStudents, setLoadingAttStudents] = useState(false);
  const [attendanceRecord, setAttendanceRecord] = useState<AttendanceRecord>({});
  const [attendanceNotes, setAttendanceNotes]   = useState('');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [completingSession, setCompletingSession] = useState(false);

  // Per-card status controls
  const [cardStatusMap, setCardStatusMap]     = useState<Record<string, string>>({});
  const [savingStatusId, setSavingStatusId]   = useState<string | null>(null);

  // Walk-in form
  const [walkinSelectedStudents, setWalkinSelectedStudents] = useState<Student[]>([]);
  const [walkinLevel, setWalkinLevel]         = useState('');
  const [walkinCoach, setWalkinCoach]         = useState('');
  const [walkinDate, setWalkinDate]           = useState('');
  const [walkinStartTime, setWalkinStartTime] = useState('10:00');
  const [walkinEndTime, setWalkinEndTime]     = useState('11:00');
  const [walkinCharge, setWalkinCharge]       = useState('');
  const [walkinSearchQuery, setWalkinSearchQuery]     = useState('');
  const [isWalkinDropdownOpen, setIsWalkinDropdownOpen] = useState(false);

  // Individual form
  const [indivLevel, setIndivLevel]           = useState('');
  const [indivStudent, setIndivStudent]       = useState('');
  const [indivCoach, setIndivCoach]           = useState('');
  const [indivDate, setIndivDate]             = useState('');
  const [indivStartTime, setIndivStartTime]   = useState('10:00');
  const [indivEndTime, setIndivEndTime]       = useState('11:00');
  const [indivNotes, setIndivNotes]           = useState('');

  // Batch session form
  const [batchModalBatchId, setBatchModalBatchId]   = useState('');
  const [batchModalCoachId, setBatchModalCoachId]   = useState('');
  const [batchModalStartTime, setBatchModalStartTime] = useState('10:00');
  const [batchModalEndTime, setBatchModalEndTime]   = useState('11:00');
  const [batchModalFromDate, setBatchModalFromDate] = useState('');
  const [batchModalToDate, setBatchModalToDate]     = useState('');
  const [batchModalDays, setBatchModalDays]         = useState<string[]>([]);
  const [batchModalTopic, setBatchModalTopic]       = useState('');

  // Edit session
  const [editingSession, setEditingSession] = useState<UnifiedSession | null>(null);
  const [editNotes, setEditNotes]           = useState('');
  const [editCoach, setEditCoach]           = useState('');
  const [editStatus, setEditStatus]         = useState('');

  const walkinRef = useRef<HTMLDivElement>(null);

  // ── Helpers ─────────────────────────────────────────────────────────────

  const getDurationText = (start: string, end: string) => {
    if (!start || !end) return '';
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let d = (eh * 60 + em) - (sh * 60 + sm);
    if (d < 0) d += 24 * 60;
    return `Duration: ${Math.floor(d / 60)}h ${d % 60}m`;
  };

  const getDurationMins = (start: string, end: string) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let d = (eh * 60 + em) - (sh * 60 + sm);
    if (d < 0) d += 24 * 60;
    return d;
  };

  const getLocalDateString = (date: Date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const openWalkinModal = () => {
    setWalkinSelectedStudents([]);
    setWalkinLevel('');
    setWalkinCoach('');
    setWalkinDate(getLocalDateString(new Date()));
    setWalkinStartTime('10:00');
    setWalkinEndTime('11:00');
    setWalkinCharge('');
    setIsWalkinOpen(true);
  };

  const openIndividualModal = () => {
    setIndivLevel('');
    setIndivStudent('');
    setIndivCoach('');
    setIndivDate(getLocalDateString(new Date()));
    setIndivStartTime('10:00');
    setIndivEndTime('11:00');
    setIndivNotes('');
    setIsIndividualOpen(true);
  };

  const openBatchModal = () => {
    const today = new Date();
    const oneMonthLater = new Date();
    oneMonthLater.setDate(today.getDate() + 30);
    setBatchModalBatchId('');
    setBatchModalCoachId('');
    setBatchModalStartTime('10:00');
    setBatchModalEndTime('11:00');
    setBatchModalFromDate(getLocalDateString(today));
    setBatchModalToDate(getLocalDateString(oneMonthLater));
    setBatchModalDays([]);
    setBatchModalTopic('');
    setIsBatchOpen(true);
  };

  // ── Effects ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (walkinRef.current && !walkinRef.current.contains(e.target as Node)) {
        setIsWalkinDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (batchModalBatchId) {
      const b = batches.find(b => b.id === batchModalBatchId);
      if (b) {
        if (b.coach_id) setBatchModalCoachId(b.coach_id);
        
        // Mapped days for recurrence Mon, Tue, etc.
        if (b.days && Array.isArray(b.days) && b.days.length > 0) {
          const dayMap: Record<string, string> = {
            monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu', friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
            mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun'
          };
          const mappedDays = b.days
            .map(d => dayMap[d.toLowerCase()])
            .filter((d): d is string => !!d);
          setBatchModalDays(mappedDays);
        } else {
          // Fallback: Try to parse recurrence days from time_slot or name
          const daysFound: string[] = [];
          const dayKeys = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
          const textToSearch = `${b.time_slot || ''} ${b.name || ''}`.toLowerCase();
          
          dayKeys.forEach(dk => {
            const regex = new RegExp(`\\b${dk.toLowerCase()}`, 'i');
            if (regex.test(textToSearch)) {
              daysFound.push(dk);
            }
          });
          setBatchModalDays(daysFound);
        }
        
        // Parse time_slot like "16:00-17:00" or legacy "Mon/Wed 5:00 PM"
        if (b.time_slot) {
          const parts = b.time_slot.split(/[-—]/).map(p => p.trim());
          const parseTime = (tStr: string): string => {
            const match = tStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
            if (match) {
              let hh = parseInt(match[1]);
              const mm = match[2].padStart(2, '0');
              const ampm = match[3];
              if (ampm) {
                if (ampm.toUpperCase() === 'PM' && hh < 12) hh += 12;
                if (ampm.toUpperCase() === 'AM' && hh === 12) hh = 0;
              }
              return `${String(hh).padStart(2, '0')}:${mm}`;
            }
            return tStr;
          };

          if (parts.length === 2) {
            setBatchModalStartTime(parseTime(parts[0]));
            setBatchModalEndTime(parseTime(parts[1]));
          } else if (parts.length === 1) {
            const parsedStart = parseTime(parts[0]);
            if (/^\d{2}:\d{2}$/.test(parsedStart)) {
              setBatchModalStartTime(parsedStart);
              const [hh, mm] = parsedStart.split(':').map(Number);
              const newHh = (hh + 1) % 24;
              setBatchModalEndTime(`${String(newHh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
            }
          }
        }
      }
    }
  }, [batchModalBatchId, batches]);

  // ── Data loading ─────────────────────────────────────────────────────────

  const loadOptions = useCallback(async () => {
    try {
      const [levelsData, batchesData, coachesData, studentsData] = await Promise.all([
        fetchWithAuth('/levels').catch(() => []),
        fetchWithAuth('/batches').catch(() => []),
        fetchWithAuth('/coaches').catch(() => []),
        fetchWithAuth('/students').catch(() => []),
      ]);
      setLevels(levelsData || []);
      setBatches(batchesData || []);
      setCoaches(coachesData || []);
      setStudents(studentsData || []);
    } catch (err) {
      console.error('Failed to load options:', err);
    }
  }, []);

  const loadSessionsList = useCallback(async () => {
    if (!academy) return;
    setLoading(true);
    try {
      const [attSessions, extraSessions] = await Promise.all([
        fetchWithAuth('/attendance-sessions').catch(() => []),
        fetchWithAuth('/extra-sessions').catch(() => []),
      ]);

      const merged: UnifiedSession[] = [];

      (attSessions || []).forEach((s: AttendanceSession) => {
        const batchObj = batches.find(b => b.id === s.batch_id);
        // batch.level might be stored as a UUID or as a plain name string
        const levelById   = levels.find(l => l.id === batchObj?.level);
        const levelByName = levels.find(l => 
          l.name?.toLowerCase() === batchObj?.level?.toLowerCase() ||
          (l.name && batchObj?.level && l.name.toLowerCase().substring(0, 3) === batchObj.level.toLowerCase().substring(0, 3))
        );
        const resolvedLevel = levelById || levelByName;
        const startTime = s.started_at ? format(new Date(s.started_at), 'HH:mm') : '';
        const endTime   = s.expires_at  ? format(new Date(s.expires_at), 'HH:mm') : '';
        merged.push({
          id: s.id, type: 'BATCH',
          name: s.batches?.name || batchObj?.name || 'Regular Batch Class',
          date: s.started_at || new Date().toISOString(),
          timeRange: startTime && endTime ? `${startTime} → ${endTime}` : 'Regular Slot',
          coach: s.coaches?.name || 'Unassigned Coach',
          level: resolvedLevel?.name || batchObj?.level || 'N/A',
          levelId: resolvedLevel?.id || '',
          status: s.status || (s.is_active ? 'ACTIVE' : 'ENDED'),
          batchId: s.batch_id, coachId: s.coach_id || undefined, raw: s,
        });
      });

      (extraSessions || []).forEach((s: ExtraSession) => {
        const studentObj = students.find(st => st.id === s.student_id);
        const levelById   = levels.find(l => l.id === studentObj?.level);
        const levelByName = levels.find(l => 
          l.name?.toLowerCase() === studentObj?.level?.toLowerCase() ||
          (l.name && studentObj?.level && l.name.toLowerCase().substring(0, 3) === studentObj.level.toLowerCase().substring(0, 3))
        );
        const resolvedLevel = levelById || levelByName;
        // For extra sessions linked to a batch, also check the batch level
        const batchObj = s.batch_id ? batches.find(b => b.id === s.batch_id) : undefined;
        const batchLevelById   = batchObj ? levels.find(l => l.id === batchObj.level) : undefined;
        const batchLevelByName = batchObj ? levels.find(l => 
          l.name?.toLowerCase() === batchObj?.level?.toLowerCase() ||
          (l.name && batchObj?.level && l.name.toLowerCase().substring(0, 3) === batchObj.level.toLowerCase().substring(0, 3))
        ) : undefined;
        const resolvedBatchLevel = batchLevelById || batchLevelByName;
        const finalLevel = resolvedLevel || resolvedBatchLevel;
        const startTime = s.scheduled_at ? format(new Date(s.scheduled_at), 'HH:mm') : '';
        const endTime   = s.scheduled_at
          ? format(new Date(new Date(s.scheduled_at).getTime() + s.duration_minutes * 60 * 1000), 'HH:mm')
          : '';
        merged.push({
          id: s.id,
          type: s.reason === 'WALK_IN' ? 'WALK_IN' : 'INDIVIDUAL',
          name: s.students?.name || studentObj?.name || 'Makeup / Extra Student',
          date: s.scheduled_at || new Date().toISOString(),
          timeRange: startTime && endTime ? `${startTime} → ${endTime}` : `${s.duration_minutes}m`,
          coach: s.coaches?.name || 'Unassigned Coach',
          level: finalLevel?.name || studentObj?.level || 'N/A',
          levelId: finalLevel?.id || '',
          status: s.status,
          batchId: s.batch_id || undefined, coachId: s.coach_id || undefined, raw: s,
        });
      });

      setSessions(merged);

      // Initialise per-card status map
      const statusInit: Record<string, string> = {};
      merged.forEach(s => { statusInit[s.id] = s.status; });
      setCardStatusMap(statusInit);

    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to fetch sessions', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, batches, levels, students, toast]);

  useEffect(() => { loadOptions(); }, [loadOptions]);
  useEffect(() => {
    if (levels.length > 0 || batches.length > 0 || students.length > 0) {
      loadSessionsList();
    }
  }, [loadSessionsList, levels.length, batches.length, students.length]);

  // ── Status Control ───────────────────────────────────────────────────────

  const handleSaveStatus = async (session: UnifiedSession) => {
    const newStatus = cardStatusMap[session.id];
    if (!newStatus || newStatus === session.status) return;
    setSavingStatusId(session.id);
    try {
      if (session.type === 'BATCH') {
        await fetchWithAuth(`/attendance-sessions/${session.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus }),
        });
      } else {
        await fetchWithAuth(`/extra-sessions/${session.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: newStatus }),
        });
      }
      toast('Status updated', 'success');
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    } finally {
      setSavingStatusId(null);
    }
  };

  // ── Mark Attendance ──────────────────────────────────────────────────────

  const openMarkAttendance = async (session: UnifiedSession) => {
    setLoadingAttStudents(true);
    setActiveAttendance(session);
    setAttendanceRecord({});
    setAttendanceNotes('');
    setAttendanceSearch('');
    setSessionCheckins([]);
    try {
      const dateStr = format(new Date(session.date), 'yyyy-MM-dd');
      
      const promises: [Promise<Student[]>, Promise<ExistingAttendance[]>, Promise<SessionCheckin[]>] = [
        fetchWithAuth<Student[]>(`/batches/${session.batchId}/members`).catch(() => []),
        fetchWithAuth<ExistingAttendance[]>(`/attendance?batch_id=${session.batchId}&date=${dateStr}`).catch(() => []),
        session.type === 'BATCH'
          ? fetchWithAuth<SessionCheckin[]>(`/attendance-sessions/${session.id}/checkins`).catch(() => [])
          : Promise.resolve([])
      ];
      
      const [members, existingAttendance, checkinsData] = await Promise.all(promises);
      
      const memberList: Student[] = members || [];
      setAttendanceBatchStudents(memberList);
      setSessionCheckins(checkinsData || []);
      
      // Default record populated from existing attendance or fallback to PRESENT
      const rec: AttendanceRecord = {};
      let loadedNotes = '';
      
      memberList.forEach(s => {
        const found = (existingAttendance || []).find((a: ExistingAttendance) => a.student_id === s.id);
        if (found) {
          rec[s.id] = found.status;
          if (found.session_notes) {
            loadedNotes = found.session_notes;
          }
        } else {
          rec[s.id] = 'PRESENT';
        }
      });
      
      setAttendanceRecord(rec);
      setAttendanceNotes(loadedNotes || (session.type === 'BATCH' ? (session.raw as AttendanceSession).topic || '' : ''));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load attendance details', 'error');
    } finally {
      setLoadingAttStudents(false);
    }
  };

  const handleMarkAll = (status: 'PRESENT' | 'ABSENT') => {
    const rec: AttendanceRecord = {};
    attendanceBatchStudents.forEach(s => { rec[s.id] = status; });
    setAttendanceRecord(rec);
    toast(`All students marked as ${status}`, status === 'ABSENT' ? 'error' : 'success');
  };

  const handleSaveAttendance = async () => {
    if (!activeAttendance) return;
    if (!attendanceNotes.trim()) {
      toast('Session notes are required before saving', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      const date = format(new Date(activeAttendance.date), 'yyyy-MM-dd');
      const records = attendanceBatchStudents.map(s => ({
        student_id: s.id,
        status: attendanceRecord[s.id] || 'PRESENT',
        date,
        batch_id: activeAttendance.batchId,
        session_notes: attendanceNotes,
      }));
      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      toast('Attendance saved successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save attendance', 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!activeAttendance) return;
    if (!attendanceNotes.trim()) {
      toast('Session notes are required before completing', 'error');
      return;
    }
    setCompletingSession(true);
    try {
      // Save attendance first
      const date = format(new Date(activeAttendance.date), 'yyyy-MM-dd');
      const records = attendanceBatchStudents.map(s => ({
        student_id: s.id,
        status: attendanceRecord[s.id] || 'PRESENT',
        date,
        batch_id: activeAttendance.batchId,
        session_notes: attendanceNotes,
      }));
      await fetchWithAuth('/attendance/batch-mark', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      // Then mark session as COMPLETED
      await fetchWithAuth(`/attendance-sessions/${activeAttendance.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED', is_active: false }),
      });
      toast('Session completed successfully!', 'success');
      setActiveAttendance(null);
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to complete session', 'error');
    } finally {
      setCompletingSession(false);
    }
  };

  // ── Delete / Cancel ──────────────────────────────────────────────────────

  const handleCancelDeleteSession = async (session: UnifiedSession) => {
    if (!window.confirm(`Remove session: "${session.name}"?`)) return;
    try {
      if (session.type === 'BATCH') {
        await fetchWithAuth(`/attendance-sessions/${session.id}/end`, { method: 'PATCH' });
        toast('Session ended', 'success');
      } else {
        await fetchWithAuth(`/extra-sessions/${session.id}`, { method: 'DELETE' });
        toast('Session cancelled', 'success');
      }
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  // ── Walk-in Submit ───────────────────────────────────────────────────────

  const handleCreateWalkin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (walkinSelectedStudents.length === 0) { toast('Select at least one student', 'error'); return; }
    if (!walkinDate || !walkinStartTime || !walkinEndTime || !walkinCharge) { toast('Fill all required fields', 'error'); return; }
    setSubmitting(true);
    try {
      const duration = getDurationMins(walkinStartTime, walkinEndTime);
      const scheduledAt = new Date(`${walkinDate}T${walkinStartTime}:00`).toISOString();
      await Promise.all(walkinSelectedStudents.map(student =>
        fetchWithAuth('/extra-sessions', {
          method: 'POST',
          body: JSON.stringify({
            student_id: student.id, coach_id: walkinCoach || null,
            scheduled_at: scheduledAt, duration_minutes: duration,
            reason: 'WALK_IN',
            notes: `Walk-in Session. Charge: ₹${walkinCharge}`.trim(),
          }),
        })
      ));
      toast('Walk-in session created', 'success');
      setIsWalkinOpen(false);
      setWalkinSelectedStudents([]); setWalkinLevel(''); setWalkinCoach('');
      setWalkinDate(''); setWalkinStartTime('10:00'); setWalkinEndTime('11:00'); setWalkinCharge('');
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create walk-in session', 'error');
    } finally { setSubmitting(false); }
  };

  // ── Individual Submit ────────────────────────────────────────────────────

  const handleCreateIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!indivStudent || !indivDate || !indivStartTime || !indivEndTime) { toast('Fill all required fields', 'error'); return; }
    setSubmitting(true);
    try {
      const duration = getDurationMins(indivStartTime, indivEndTime);
      const scheduledAt = new Date(`${indivDate}T${indivStartTime}:00`).toISOString();
      const newSession = await fetchWithAuth<ExtraSession>('/extra-sessions', {
        method: 'POST',
        body: JSON.stringify({
          student_id: indivStudent, coach_id: indivCoach || null,
          scheduled_at: scheduledAt, duration_minutes: duration,
          reason: 'INDIVIDUAL', notes: indivNotes.trim() || 'Individual session',
        }),
      });
      if (newSession?.id) {
        await fetchWithAuth(`/extra-sessions/${newSession.id}`, {
          method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }),
        });
      }
      toast('Individual session logged', 'success');
      setIsIndividualOpen(false);
      setIndivLevel(''); setIndivStudent(''); setIndivCoach('');
      setIndivDate(''); setIndivStartTime('10:00'); setIndivEndTime('11:00'); setIndivNotes('');
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create individual session', 'error');
    } finally { setSubmitting(false); }
  };

  // ── Batch Sessions Submit ─────────────────────────────────────────────────

  const handleCreateBatchSessions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchModalBatchId || !batchModalFromDate || !batchModalToDate) { toast('Fill all required fields', 'error'); return; }
    if (batchModalDays.length === 0) { toast('Select at least one recurrence day', 'error'); return; }
    setSubmitting(true);
    try {
      const dates: string[] = [];
      const start = new Date(batchModalFromDate + 'T00:00:00');
      const end   = new Date(batchModalToDate + 'T23:59:59');
      const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const targetDays = batchModalDays.map(d => dayMap[d]);
      const current = new Date(start);
      while (current <= end) {
        if (targetDays.includes(current.getDay())) {
          dates.push(getLocalDateString(current));
        }
        current.setDate(current.getDate() + 1);
      }
      if (dates.length === 0) { toast('No matching dates found', 'error'); setSubmitting(false); return; }

      const sessionsToInsert = dates.map(dateStr => ({
        batch_id: batchModalBatchId,
        coach_id: batchModalCoachId || null,
        topic: batchModalTopic.trim() || 'Regular Batch Class',
        session_pin: Math.floor(100000 + Math.random() * 900000).toString(),
        is_active: false,
        status: 'PENDING',
        started_at: new Date(`${dateStr}T${batchModalStartTime}:00`).toISOString(),
        expires_at: new Date(`${dateStr}T${batchModalEndTime}:00`).toISOString(),
      }));

      await fetchWithAuth('/attendance-sessions/bulk', {
        method: 'POST',
        body: JSON.stringify({ sessions: sessionsToInsert }),
      });

      toast(`Scheduled ${dates.length} batch sessions!`, 'success');
      setIsBatchOpen(false);
      setBatchModalBatchId(''); setBatchModalCoachId('');
      setBatchModalStartTime('10:00'); setBatchModalEndTime('11:00');
      setBatchModalFromDate(''); setBatchModalToDate('');
      setBatchModalDays([]); setBatchModalTopic('');
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to schedule batch sessions', 'error');
    } finally { setSubmitting(false); }
  };

  const handleGenerateMonthly = async () => {
    if (!window.confirm("Pre-generate all class sessions for the next calendar month?")) return;
    setGeneratingMonthly(true);
    try {
      const res = await fetchWithAuth<{ sessionsCreated: number }>('/attendance-sessions/generate-monthly', {
        method: 'POST',
      });
      toast(`Successfully generated ${res.sessionsCreated || 0} sessions for next month!`, 'success');
      loadSessionsList();
    } catch (err: any) {
      toast(err.message || 'Failed to generate sessions', 'error');
    } finally {
      setGeneratingMonthly(false);
    }
  };

  // ── Edit Session Submit ──────────────────────────────────────────────────

  const handleEditSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    setSubmitting(true);
    try {
      if (editingSession.type === 'BATCH') {
        const { error } = await supabase
          .from('attendance_sessions')
          .update({ topic: editNotes || null, coach_id: editCoach || null })
          .eq('id', editingSession.id);
        if (error) throw error;
      } else {
        await fetchWithAuth(`/extra-sessions/${editingSession.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ notes: editNotes, coach_id: editCoach, status: editStatus }),
        });
      }
      toast('Session updated', 'success');
      setIsEditModalOpen(false); setEditingSession(null);
      loadSessionsList();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update session', 'error');
    } finally { setSubmitting(false); }
  };

  const openEditModal = (session: UnifiedSession) => {
    setEditingSession(session);
    setEditNotes(session.type === 'BATCH'
      ? (session.raw as AttendanceSession).topic || ''
      : (session.raw as ExtraSession).notes || ''
    );
    setEditCoach(session.coachId || '');
    setEditStatus(session.status || '');
    setIsEditModalOpen(true);
  };

  const toggleBatchDay = (day: string) => {
    setBatchModalDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  // ── Filtered / derived data ───────────────────────────────────────────────

  const filteredStudentsForWalkin = students
    .filter(st => {
      if (!walkinLevel) return true;
      const levelObj = levels.find(l => l.id === walkinLevel);
      return st.level?.toLowerCase() === levelObj?.name?.toLowerCase() || st.level === walkinLevel;
    })
    .filter(st =>
      st.name.toLowerCase().includes(walkinSearchQuery.toLowerCase()) &&
      !walkinSelectedStudents.some(sel => sel.id === st.id)
    );

  const filteredStudentsForIndiv = students.filter(st => {
    if (!indivLevel) return true;
    const levelObj = levels.find(l => l.id === indivLevel);
    return st.level?.toLowerCase() === levelObj?.name?.toLowerCase() || st.level === indivLevel;
  });

  const filteredSessions = sessions
    .filter(s => {
      // ── Date range filter ──
      if (dateFrom || dateTo) {
        const sessionDate = new Date(s.date);
        sessionDate.setHours(0, 0, 0, 0);
        if (dateFrom) {
          const from = new Date(dateFrom + 'T00:00:00');
          if (sessionDate < from) return false;
        }
        if (dateTo) {
          const to = new Date(dateTo + 'T23:59:59');
          if (sessionDate > to) return false;
        }
      }
      // ── Level filter: compare by ID first, fallback to name comparison ──
      if (levelFilter !== 'all') {
        const filterLevelObj = levels.find(l => l.id === levelFilter);
        const filterLevelName = filterLevelObj?.name?.toLowerCase() || levelFilter.toLowerCase();
        const matchById   = s.levelId === levelFilter;
        const matchByName = s.level?.toLowerCase() === filterLevelName ||
                            (s.level && filterLevelName && s.level.toLowerCase().substring(0, 3) === filterLevelName.substring(0, 3));
        if (!matchById && !matchByName) return false;
      }
      // ── Batch filter: match on batchId ──
      if (batchFilter !== 'all') {
        if (!s.batchId || s.batchId !== batchFilter) return false;
      }
      // ── Status filter ──
      if (statusFilter !== 'all') {
        const sf = statusFilter.toUpperCase();
        const ss = s.status?.toUpperCase();
        if (sf === 'PENDING') {
          if (ss !== 'PENDING' && ss !== 'ACTIVE') return false;
        } else if (sf === 'CANCELLED') {
          if (ss !== 'CANCELLED' && ss !== 'ENDED') return false;
        } else {
          if (ss !== sf) return false;
        }
      }
      // ── Search ──
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (
          !s.name.toLowerCase().includes(q) &&
          !s.coach.toLowerCase().includes(q) &&
          !s.level.toLowerCase().includes(q)
        ) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      }
      if (sortBy === 'status_asc') {
        const STATUS_ORDER: Record<string, number> = {
          PENDING: 1,
          ACTIVE: 2,
          SCHEDULED: 3,
          COMPLETED: 4,
          CANCELLED: 5,
          ENDED: 6
        };
        const rankA = STATUS_ORDER[a.status.toUpperCase()] || 99;
        const rankB = STATUS_ORDER[b.status.toUpperCase()] || 99;
        return rankA - rankB;
      }
      if (sortBy === 'id_desc') {
        return b.id.localeCompare(a.id);
      }
      if (sortBy === 'id_asc') {
        return a.id.localeCompare(b.id);
      }
      return 0;
    });

  const attendanceFilteredStudents = attendanceBatchStudents.filter(s =>
    s.name.toLowerCase().includes(attendanceSearch.toLowerCase())
  );

  // ── MARK ATTENDANCE VIEW ──────────────────────────────────────────────────

  if (activeAttendance) {
    const batchObj = batches.find(b => b.id === activeAttendance.batchId);
    const presentCount = attendanceBatchStudents.filter(s => attendanceRecord[s.id] === 'PRESENT').length;
    const absentCount  = attendanceBatchStudents.filter(s => attendanceRecord[s.id] === 'ABSENT').length;
    const isCompleted = activeAttendance.status === 'COMPLETED';

    return (
      <div className="p-4 sm:p-6 space-y-4 max-w-7xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => setActiveAttendance(null)}
          className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-full text-sm font-semibold text-slate-700 transition-all shadow-sm w-fit cursor-pointer"
        >
          <ArrowLeft size={14} /> Back
        </button>

        {/* Attendance Header Card */}
        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500 w-full" />
          <div className="p-6 flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div>
              <h1 className="text-3xl font-extrabold text-purple-600 leading-tight">Session Attendance</h1>
              <p className="text-sm text-slate-500 mt-1 font-medium">
                {activeAttendance.level} • {activeAttendance.name}
                {' — '}{format(new Date(activeAttendance.date), 'dd/MM/yyyy')}, {activeAttendance.timeRange.replace('→', '—')}
              </p>
              
              <div className="mt-4 space-y-1.5 text-sm font-medium text-slate-800">
                <p>
                  <span className="font-bold text-slate-700">Coach:</span>{' '}
                  {activeAttendance.coachId ? (
                    <a href={`/coaches/${activeAttendance.coachId}`} className="text-blue-500 hover:underline font-semibold">
                      {activeAttendance.coach}
                    </a>
                  ) : (
                    <span className="font-semibold text-blue-500">{activeAttendance.coach}</span>
                  )}
                </p>
                <p>
                  <span className="font-bold text-slate-700">Status:</span>{' '}
                  <span className="font-semibold text-slate-900">{activeAttendance.status || 'PENDING'}</span>
                </p>
                <p>
                  <span className="font-bold text-slate-700">Session Notes:</span>{' '}
                  <span className="font-medium text-slate-600">{attendanceNotes || 'N/A'}</span>
                </p>
              </div>
            </div>

            {/* Top Actions (only if not completed) */}
            {!isCompleted && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => handleMarkAll('PRESENT')}
                  className="px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xl text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <CheckCircle size={13} /> Mark All Present
                </button>
                <button
                  onClick={() => handleMarkAll('ABSENT')}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <XCircle size={13} /> Mark All Absent
                </button>
                <button
                  onClick={handleSaveAttendance}
                  disabled={savingAttendance}
                  className="px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded-xl text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {savingAttendance ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  Save Attendance
                </button>
                <button
                  onClick={handleCompleteSession}
                  disabled={completingSession}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {completingSession ? <Loader2 size={13} className="animate-spin" /> : <ClipboardCheck size={13} />}
                  Complete Session
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stats (only if not completed) */}
        {!isCompleted && (
          <div className="flex items-center gap-4 text-sm font-bold">
            <span className="text-emerald-600">{presentCount} Present</span>
            <span className="text-rose-500">{absentCount} Absent</span>
            <span className="text-slate-400">{attendanceBatchStudents.length} Total</span>
          </div>
        )}

        {/* Session Notes Input (only if not completed) */}
        {!isCompleted && (
          <div className="bg-white rounded-2xl border border-rose-100 bg-rose-50/30 p-5 space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-1">
              Session Notes <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Covered fork tactics, students engaged well..."
              value={attendanceNotes}
              onChange={e => setAttendanceNotes(e.target.value)}
              className="w-full px-4 py-3 border border-rose-100 focus:border-rose-300 focus:ring-2 focus:ring-rose-50 rounded-xl text-sm font-medium bg-white outline-none resize-none transition-all"
            />
            <p className="text-[10px] text-rose-400 font-semibold">Required before saving or completing the session</p>
          </div>
        )}

        {/* Search Students */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search students... (name or #id)"
            value={attendanceSearch}
            onChange={e => setAttendanceSearch(e.target.value)}
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium bg-white outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-50 transition-all"
          />
        </div>

        {/* Check-in/out info banner (only if not completed) */}
        {!isCompleted && (
          <div className="flex items-start gap-3 px-4 py-3 bg-blue-50 border-l-4 border-blue-500 rounded-r-xl text-sm">
            <span className="text-blue-500 font-bold shrink-0">ℹ️</span>
            <div>
              <p className="font-bold text-blue-700">Check-in and Check-out Times</p>
              <p className="text-blue-600 font-medium text-xs mt-0.5">
                These times are <span className="font-bold">optional</span>. Only fill them in when a student's attended time differs from the scheduled session time.
              </p>
            </div>
          </div>
        )}

        {/* Attendance Table Card */}
        {loadingAttStudents ? (
          <div className="flex items-center justify-center py-16 gap-3">
            <Loader2 size={24} className="animate-spin text-indigo-600" />
            <span className="text-sm font-semibold text-slate-400">Loading students...</span>
          </div>
        ) : attendanceBatchStudents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center">
            <Users size={36} className="mx-auto text-slate-300 mb-3" />
            <p className="text-sm font-bold text-slate-500">No students in this batch</p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Batch Students</h2>
            <div className="overflow-hidden border border-slate-100 rounded-2xl">
              {/* Table header */}
              <div className="grid grid-cols-[2fr_1.2fr_1.5fr_1.5fr_1.5fr] px-5 py-3.5 bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <span>Student</span>
                <span>Status</span>
                <span>Check-in Time</span>
                <span>Check-out Time</span>
                <span>Carry Forward</span>
              </div>
              
              <div className="divide-y divide-slate-50">
                {attendanceFilteredStudents.map(student => {
                  const status = attendanceRecord[student.id] || 'PRESENT';
                  const isPresent = status === 'PRESENT';
                  const carryForward = batchObj?.carry_forward_policy || 'NOT_ALLOWED';
                  
                  // Compute check-in/out times
                  const checkin = sessionCheckins.find(c => c.student_id === student.id);
                  let checkInDisplay = '—';
                  let checkOutDisplay = '—';
                  if (status === 'PRESENT' || status === 'LATE' || status === 'EXCUSED') {
                    if (checkin) {
                      checkInDisplay = format(new Date(checkin.checked_in_at), 'dd/MM/yyyy HH:mm');
                    } else {
                      checkInDisplay = format(new Date(activeAttendance.date), 'dd/MM/yyyy HH:mm');
                    }
                    // Check-out is the session's end time
                    const endTimeStr = activeAttendance.type === 'BATCH' 
                      ? (activeAttendance.raw as AttendanceSession).expires_at 
                      : new Date(new Date(activeAttendance.date).getTime() + ((activeAttendance.raw as ExtraSession).duration_minutes || 60) * 60000).toISOString();
                    checkOutDisplay = format(new Date(endTimeStr), 'dd/MM/yyyy HH:mm');
                  }
                  
                  return (
                    <div
                      key={student.id}
                      className={cn(
                        'grid grid-cols-[2fr_1.2fr_1.5fr_1.5fr_1.5fr] px-5 py-4 items-center transition-colors text-sm',
                        isCompleted 
                          ? 'hover:bg-slate-50/50' 
                          : isPresent 
                          ? 'bg-emerald-50/20 hover:bg-emerald-50/30' 
                          : status === 'ABSENT' 
                          ? 'bg-rose-50/20 hover:bg-rose-50/30' 
                          : 'bg-amber-50/10 hover:bg-amber-50/20'
                      )}
                    >
                      {/* Student link */}
                      <span className="font-bold text-slate-800">
                        <a href={`/students/${student.id}`} className="text-blue-500 hover:underline">
                          {student.name}
                        </a>
                      </span>
                      
                      {/* Status */}
                      <div>
                        {isCompleted ? (
                          <span className={cn(
                            'font-bold text-sm',
                            isPresent ? 'text-emerald-600' : status === 'ABSENT' ? 'text-rose-500' : 'text-amber-500'
                          )}>
                            {status}
                          </span>
                        ) : (
                          <select
                            value={status}
                            onChange={e => setAttendanceRecord(prev => ({ ...prev, [student.id]: e.target.value as 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' }))}
                            className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white cursor-pointer outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-all"
                          >
                            <option value="PRESENT">Present</option>
                            <option value="ABSENT">Absent</option>
                            <option value="LATE">Late</option>
                            <option value="EXCUSED">Excused</option>
                          </select>
                        )}
                      </div>
                      
                      {/* Check-in Time */}
                      <span className="text-xs text-slate-500 font-medium">
                        {isCompleted ? checkInDisplay : (checkin ? checkInDisplay : 'Not Applicable')}
                      </span>
                      
                      {/* Check-out Time */}
                      <span className="text-xs text-slate-500 font-medium">
                        {isCompleted ? checkOutDisplay : 'Not Applicable'}
                      </span>
                      
                      {/* Carry Forward */}
                      <div>
                        <span className={cn(
                          'px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border inline-block',
                          carryForward === 'NOT_ALLOWED'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        )}>
                          Follows Batch ({carryForward})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Walk-in Students Section (only if not completed) */}
        {!isCompleted && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                🚶 Walk-in Students ({0})
              </h3>
              <button
                onClick={openWalkinModal}
                className="px-4 py-2 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={12} /> Add Walk-in Student
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SESSION CARDS LIST VIEW ───────────────────────────────────────────────

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Back Button */}
      <button
        onClick={() => window.history.back()}
        className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors uppercase tracking-wider mb-2"
      >
        <ArrowLeft size={14} /> Back
      </button>

      {/* Header Card */}
      <div className="bg-white p-6 rounded-[2.5rem] border-t-4 border-t-indigo-600 border-x border-b border-slate-100 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-3xl font-extrabold text-indigo-600 tracking-tight">Sessions</h1>
          <p className="text-xs font-medium text-slate-400 mt-1.5">
            Filter by level and batch. Mark attendance, edit or create sessions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10">
          {(role === 'Owner' || role === 'Admin') && (
            <button
              onClick={handleGenerateMonthly}
              disabled={generatingMonthly}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white rounded-full font-semibold text-sm transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              {generatingMonthly ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <RefreshCw size={16} />
              )}
              Generate Next Month's Sessions
            </button>
          )}
          <button
            onClick={openWalkinModal}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#0097a7] hover:bg-[#00838f] text-white rounded-full font-semibold text-sm transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <UserPlus size={16} />
            Add Walk-in Session
          </button>
          <button
            onClick={openIndividualModal}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#8b5cf6] hover:bg-[#7c3aed] text-white rounded-full font-semibold text-sm transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <User size={16} />
            Add Individual Session
          </button>
          <button
            onClick={openBatchModal}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-full font-semibold text-sm transition-all shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <Plus size={16} />
            Add Batch Sessions
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-sm space-y-4">
        {/* Row 1: Level / Batch / Status / Sort / Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Filter by Level</label>
            <select value={levelFilter} onChange={e => setLevelFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 bg-transparent cursor-pointer">
              <option value="all">Select level...</option>
              {levels.map((l, idx) => {
                const branchName = l.branches?.name;
                const displayName = branchName ? `${branchName} — ${l.name}` : l.name;
                return <option key={l.id} value={l.id}>{displayName} (#{idx + 1})</option>;
              })}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Filter by Batch</label>
            <select value={batchFilter} onChange={e => setBatchFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 bg-transparent cursor-pointer">
              <option value="all">Select batch...</option>
              {batches.map((b, idx) => <option key={b.id} value={b.id}>{b.name} (#{idx + 1})</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Session Status</label>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 bg-transparent cursor-pointer">
              <option value="all">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sort By</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 bg-transparent cursor-pointer">
              <option value="newest">Date (Newest First)</option>
              <option value="oldest">Date (Oldest First)</option>
              <option value="status_asc">Status (Pending → Completed)</option>
              <option value="id_desc">Session ID (High to Low)</option>
              <option value="id_asc">Session ID (Low to High)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Search Sessions</label>
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Search sessions..."
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100 bg-slate-50 focus:bg-white transition-all" />
            </div>
          </div>
        </div>

        {/* Row 2: Date Range */}
        <div className="flex flex-wrap items-end gap-3 pt-1 border-t border-slate-100">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider self-center">📅 DATE RANGE</span>
          {/* Quick Presets */}
          {[
            { label: 'Today', onClick: () => {
              const t = getLocalDateString(new Date());
              setDateFrom(t); setDateTo(t);
            }},
            { label: 'This Week', onClick: () => {
              const now = new Date();
              const day = now.getDay();
              const mon = new Date(now); mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
              const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
              setDateFrom(getLocalDateString(mon));
              setDateTo(getLocalDateString(sun));
            }},
            { label: 'This Month', onClick: () => {
              const now = new Date();
              const first = new Date(now.getFullYear(), now.getMonth(), 1);
              const last  = new Date(now.getFullYear(), now.getMonth() + 1, 0);
              setDateFrom(getLocalDateString(first));
              setDateTo(getLocalDateString(last));
            }},
            { label: 'Last Month', onClick: () => {
              const now = new Date();
              const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
              const last  = new Date(now.getFullYear(), now.getMonth(), 0);
              setDateFrom(getLocalDateString(first));
              setDateTo(getLocalDateString(last));
            }},
          ].map(p => (
            <button
              key={p.label}
              type="button"
              onClick={p.onClick}
              className="px-3 py-2 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-all"
            >
              {p.label}
            </button>
          ))}
          {/* Manual date inputs */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="flex flex-col gap-0.5">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">FROM</label>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-indigo-600 bg-white cursor-pointer"
              />
            </div>
            <span className="text-slate-300 font-bold text-sm self-end pb-1.5">→</span>
            <div className="flex flex-col gap-0.5">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">TO</label>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-indigo-600 bg-white cursor-pointer"
              />
            </div>
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="self-end pb-0.5 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                title="Clear date filter"
              >
                <X size={13} />
              </button>
            )}
          </div>
          {/* Active range label */}
          {(dateFrom || dateTo) && (
            <span className="self-end pb-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
              Showing: {dateFrom ? new Date(dateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '∞'}
              {' → '}
              {dateTo ? new Date(dateTo + 'T00:00:00').toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '∞'}
              {' ('}{filteredSessions.length} sessions{')'}
            </span>
          )}
        </div>
      </div>

      {/* Sessions List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 size={36} className="animate-spin text-indigo-600" />
          <p className="text-slate-400 text-xs font-semibold">Fetching sessions...</p>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-white rounded-[2.5rem] border border-slate-100 p-16 text-center shadow-sm max-w-lg mx-auto">
          <CalendarDays className="mx-auto text-slate-300 mb-4" size={48} />
          <h3 className="text-lg font-bold text-slate-800">No Sessions Found</h3>
          <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">
            There are no recorded sessions matching your search or filters.
            Use the top action buttons to create Walk-in, Individual or recurring Batch sessions.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session, idx) => {
            const badgeColor = session.type === 'BATCH'
              ? 'bg-blue-50 text-blue-700 border-blue-100'
              : session.type === 'WALK_IN'
              ? 'bg-teal-50 text-teal-700 border-teal-100'
              : 'bg-indigo-50 text-indigo-700 border-indigo-100';
            const badgeText = session.type === 'BATCH' ? 'Batch' : session.type === 'WALK_IN' ? 'Walk-in' : 'Individual';
            const currentStatus = cardStatusMap[session.id] || session.status;
            const batchObj = batches.find(b => b.id === session.batchId);
            const isSaving = savingStatusId === session.id;

            return (
              <div key={session.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                {/* Card top row: session badge + status badge */}
                <div className="px-5 pt-4 pb-2 flex items-center gap-3">
                  {session.type === 'BATCH' ? (() => {
                    // Extract session number from topic e.g. "Session 1" → "#1"
                    const raw = (session.raw as AttendanceSession);
                    const match = raw.topic?.match(/session\s*(\d+)/i);
                    const num = match ? match[1] : String(idx + 1);
                    return (
                      <span className="px-2.5 py-0.5 rounded-md border text-[10px] font-bold bg-slate-100 text-slate-600 border-slate-200">
                        Session #{num}
                      </span>
                    );
                  })() : (
                    <span className={cn('px-2.5 py-0.5 rounded-md border text-[10px] font-bold', badgeColor)}>
                      {badgeText}
                    </span>
                  )}
                  <span className={cn('px-2.5 py-0.5 rounded-md border text-[10px] font-bold uppercase', STATUS_BADGE[session.status.toUpperCase()] || 'bg-gray-100 text-gray-600 border-gray-200')}>
                    {session.status}
                  </span>
                </div>

                {/* Date / time row */}
                <div className="px-5 pb-3 flex items-center gap-2">
                  <Clock size={15} className="text-indigo-400 shrink-0" />
                  <span className="text-xl font-extrabold text-slate-800 tracking-tight">
                    {format(new Date(session.date), 'dd/MM/yyyy')} • {session.timeRange}
                  </span>
                </div>

                {/* Purple divider */}
                <div className="mx-5 h-px bg-gradient-to-r from-purple-200 via-indigo-200 to-blue-100" />

                {/* Info grid */}
                <div className="px-5 py-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span>🛡️</span> LEVEL
                    </p>
                    <p className="text-sm font-bold text-slate-800 mt-1">{session.level}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span>🗄️</span> BATCH
                    </p>
                    <p className="text-sm font-bold text-slate-800 mt-1">{batchObj?.name || session.name}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span>👤</span> COACH
                    </p>
                    <p className="text-sm font-bold text-purple-600 mt-1">{session.coach}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span>✔️</span> STATUS CONTROL
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <select
                        value={currentStatus}
                        onChange={e => setCardStatusMap(prev => ({ ...prev, [session.id]: e.target.value }))}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-white cursor-pointer outline-none focus:border-indigo-500 transition-all"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                        {session.type === 'BATCH' && <option value="ACTIVE">ACTIVE</option>}
                        {session.type === 'BATCH' && <option value="ENDED">ENDED</option>}
                      </select>
                      <button
                        onClick={() => handleSaveStatus(session)}
                        disabled={isSaving || currentStatus === session.status}
                        className="px-3 py-1.5 bg-slate-700 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-40 flex items-center gap-1"
                      >
                        {isSaving ? <Loader2 size={11} className="animate-spin" /> : null}
                        Save
                      </button>
                    </div>
                  </div>
                </div>

                {/* Action buttons — vary by status */}
                <div className="px-5 pb-4 flex items-center gap-3 flex-wrap">
                  {session.type === 'BATCH' && session.status.toUpperCase() === 'COMPLETED' ? (
                    // Completed batch: View Attendance | Update Notes | Reverse
                    <>
                      <button
                        onClick={() => openMarkAttendance(session)}
                        className="flex items-center gap-2 px-4 py-2 bg-[#8b5cf6] hover:bg-[#7c3aed] text-white rounded-xl text-xs font-bold uppercase tracking-wide transition-all shadow-sm"
                      >
                        <ClipboardCheck size={14} /> View Attendance
                      </button>
                      <button
                        onClick={() => openEditModal(session)}
                        className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded-xl text-xs font-bold uppercase tracking-wide transition-all shadow-sm"
                      >
                        <Edit3 size={14} /> Update Session Notes
                      </button>
                      <button
                        onClick={async () => {
                          if (!window.confirm('Reverse this session back to PENDING?')) return;
                          try {
                            await fetchWithAuth(`/attendance-sessions/${session.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'PENDING' }) });
                            toast('Session reversed to Pending', 'success');
                            loadSessionsList();
                          } catch { toast('Failed to reverse session', 'error'); }
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold uppercase tracking-wide transition-all shadow-sm"
                      >
                        <RefreshCw size={14} /> Reverse
                      </button>
                    </>
                  ) : (
                    // Pending / Active: Mark Attendance | Edit
                    <>
                      {session.type === 'BATCH' && (
                        <button
                          onClick={() => openMarkAttendance(session)}
                          className="flex items-center gap-2 px-4 py-2 bg-[#22c55e] hover:bg-[#16a34a] text-white rounded-xl text-xs font-bold uppercase tracking-wide transition-all shadow-sm"
                        >
                          <ClipboardCheck size={14} /> Mark Attendance
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(session)}
                        className="flex items-center gap-2 px-4 py-2 border-2 border-blue-400 text-blue-600 hover:bg-blue-50 rounded-xl text-xs font-bold uppercase tracking-wide transition-all"
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        onClick={() => handleCancelDeleteSession(session)}
                        className="flex items-center gap-2 px-4 py-2 border-2 border-rose-400 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold uppercase tracking-wide transition-all"
                      >
                        <Trash2 size={14} /> Cancel / Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── WALK-IN SESSION MODAL ─────────────────────────────────────────── */}
      {isWalkinOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col" style={{ maxHeight: '85vh' }} data-lenis-prevent>
            <div className="px-6 py-4 bg-[#0d9488] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏃</span>
                <h3 className="text-lg font-extrabold tracking-wide">Add Walk-in Session</h3>
              </div>
              <button type="button" onClick={() => setIsWalkinOpen(false)} className="p-1.5 hover:bg-white/10 rounded-xl text-teal-100 hover:text-white transition-all cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <form id="walkin-form" onSubmit={handleCreateWalkin} className="space-y-5">
                {/* Info Banner */}
                <div className="p-4 bg-teal-50 border border-teal-100 rounded-2xl text-xs font-semibold text-teal-800 leading-relaxed">
                  Walk-in Session: Creates a one-time session for a student who is not regularly enrolled.
                </div>

                {/* Students */}
                <div className="p-5 bg-teal-50/20 border border-teal-100/60 rounded-3xl space-y-4">
                  <h4 className="text-sm font-extrabold text-[#0d9488] uppercase tracking-wider flex items-center gap-2">
                    👥 Students <span className="text-rose-500">*</span>
                  </h4>
                  <div className="space-y-2 relative" ref={walkinRef}>
                    <div className="flex flex-wrap gap-2 p-3 border border-slate-200 focus-within:border-[#0d9488] focus-within:ring-2 focus-within:ring-teal-100 rounded-2xl bg-white min-h-[44px] items-center transition-all">
                      {walkinSelectedStudents.map(student => (
                        <span key={student.id} className="inline-flex items-center gap-1.5 bg-teal-50 text-teal-900 text-xs font-bold px-3 py-1 rounded-xl border border-teal-100">
                          {student.name}
                          <button type="button" onClick={() => setWalkinSelectedStudents(prev => prev.filter(s => s.id !== student.id))} className="text-teal-600 hover:text-teal-900 cursor-pointer">
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                      <input type="text" placeholder={walkinSelectedStudents.length > 0 ? '' : 'Search and select students...'}
                        value={walkinSearchQuery}
                        onChange={e => { setWalkinSearchQuery(e.target.value); setIsWalkinDropdownOpen(true); }}
                        onFocus={() => setIsWalkinDropdownOpen(true)}
                        className="flex-1 min-w-[150px] outline-none text-xs font-semibold bg-transparent" />
                    </div>
                    {isWalkinDropdownOpen && filteredStudentsForWalkin.length > 0 && (
                      <div className="absolute left-0 right-0 mt-1 max-h-40 overflow-y-auto bg-white border border-slate-150 rounded-2xl shadow-xl z-20 divide-y divide-slate-100">
                        {filteredStudentsForWalkin.map(student => (
                          <button type="button" key={student.id}
                            onClick={() => { setWalkinSelectedStudents(prev => [...prev, student]); setWalkinSearchQuery(''); setIsWalkinDropdownOpen(false); }}
                            className="w-full text-left px-4 py-2.5 text-xs font-bold hover:bg-slate-50 flex justify-between items-center cursor-pointer">
                            <span>{student.name}</span>
                            <span className="text-[10px] text-slate-400 uppercase">{student.level || 'No level'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Session Details */}
                <div className="p-5 bg-indigo-50/10 border border-indigo-100/60 rounded-3xl space-y-4">
                  <h4 className="text-sm font-extrabold text-indigo-900 uppercase tracking-wider">📋 Session Details</h4>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Level <span className="text-rose-500">*</span></label>
                      <select value={walkinLevel} onChange={e => { setWalkinLevel(e.target.value); setWalkinSelectedStudents([]); }}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] focus:ring-2 focus:ring-teal-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                        <option value="">Select level...</option>
                        {levels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Session Coach <span className="text-rose-500">*</span></label>
                      <select value={walkinCoach} onChange={e => setWalkinCoach(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] focus:ring-2 focus:ring-teal-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                        <option value="">Select coach...</option>
                        {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Timing */}
                <div className="p-5 bg-blue-50/10 border border-blue-100/60 rounded-3xl space-y-4">
                  <h4 className="text-sm font-extrabold text-blue-900 uppercase tracking-wider">⏰ Timing</h4>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Session Date <span className="text-rose-500">*</span></label>
                      <input type="date" value={walkinDate} onChange={e => setWalkinDate(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] focus:ring-2 focus:ring-teal-100 rounded-2xl text-xs font-semibold bg-white outline-none transition-all" required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Start Time <span className="text-rose-500">*</span></label>
                        <select value={walkinStartTime} onChange={e => setWalkinStartTime(e.target.value)}
                          className="w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                          <option value="">Select Time</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">End Time <span className="text-rose-500">*</span></label>
                        <select value={walkinEndTime} onChange={e => setWalkinEndTime(e.target.value)}
                          className="w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                          <option value="">Select Time</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Charge */}
                <div className="p-5 bg-emerald-50/20 border border-emerald-100 rounded-3xl">
                  <label className="text-sm font-extrabold text-emerald-800 uppercase tracking-wider flex items-center gap-2">
                    Session Charge (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input type="number" min="0" placeholder="e.g., 600"
                    value={walkinCharge} onChange={e => setWalkinCharge(e.target.value)}
                    className="mt-3 w-full px-4 py-3 border border-slate-200 focus:border-[#0d9488] focus:ring-2 focus:ring-teal-100 rounded-2xl text-xs font-semibold bg-white outline-none transition-all" required />
                  <p className="text-xs text-teal-600 font-semibold mt-2">This is the total charge for the entire session duration.</p>
                </div>
              </form>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => setIsWalkinOpen(false)}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer">Cancel</button>
              <button type="submit" form="walkin-form" disabled={submitting}
                className="px-5 py-2.5 bg-[#0d9488] hover:bg-[#0f766e] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Create Walk-in Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── INDIVIDUAL SESSION MODAL ──────────────────────────────────────── */}
      {isIndividualOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col" style={{ maxHeight: '85vh' }} data-lenis-prevent>
            <div className="px-6 py-4 bg-[#6366f1] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xl">👤</span>
                <h3 className="text-lg font-extrabold tracking-wide">Add Individual Session</h3>
              </div>
              <button type="button" onClick={() => setIsIndividualOpen(false)} className="p-1.5 hover:bg-white/10 rounded-xl text-indigo-100 hover:text-white transition-all cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <form id="individual-form" onSubmit={handleCreateIndividual} className="space-y-5">
                {/* Info Banner */}
                <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl text-[13px] font-semibold text-indigo-950 space-y-1">
                  <p className="font-bold text-indigo-600">Automatic Actions:</p>
                  <ul className="list-disc list-inside space-y-0.5 pl-1 text-indigo-800 text-xs">
                    <li>Attendance will be automatically marked as <strong>PRESENT</strong></li>
                    <li>Session charge will be <strong>deducted immediately</strong> from student's wallet</li>
                    <li>Session status will be set to <strong>COMPLETED</strong> (for accounting purposes)</li>
                  </ul>
                </div>

                {/* Details */}
                <div className="p-5 bg-indigo-50/20 border border-indigo-100 rounded-[1.5rem] space-y-4">
                  <h4 className="text-sm font-extrabold text-indigo-800 uppercase tracking-wider">📋 Session Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Level *</label>
                      <select value={indivLevel} onChange={e => { setIndivLevel(e.target.value); setIndivStudent(''); }}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#6366f1] focus:ring-2 focus:ring-indigo-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                        <option value="">Select Level</option>
                        {levels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Student Name *</label>
                      <select value={indivStudent} onChange={e => setIndivStudent(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#6366f1] focus:ring-2 focus:ring-indigo-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                        <option value="">Select Student</option>
                        {filteredStudentsForIndiv.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Session Coach *</label>
                      <select value={indivCoach} onChange={e => setIndivCoach(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#6366f1] focus:ring-2 focus:ring-indigo-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                        <option value="">Select Coach</option>
                        {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Timing */}
                <div className="p-6 bg-blue-50/20 border border-blue-100 rounded-[1.5rem] space-y-4">
                  <h4 className="text-sm font-extrabold text-blue-800 uppercase tracking-wider">⏰ Timing</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Session Date *</label>
                      <input type="date" value={indivDate} onChange={e => setIndivDate(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200 focus:border-[#6366f1] focus:ring-2 focus:ring-indigo-100 rounded-2xl text-xs font-semibold bg-white outline-none transition-all" required />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Start / End Time *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <select value={indivStartTime} onChange={e => setIndivStartTime(e.target.value)}
                          className="w-full px-3 py-3 border border-slate-200 focus:border-[#6366f1] rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                          <option value="">Start</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                        <select value={indivEndTime} onChange={e => setIndivEndTime(e.target.value)}
                          className="w-full px-3 py-3 border border-slate-200 focus:border-[#6366f1] rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                          <option value="">End</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                      </div>
                      {indivStartTime && indivEndTime && (
                        <p className="text-[10px] text-blue-600 font-bold">{getDurationText(indivStartTime, indivEndTime)}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div className="p-5 bg-rose-50/30 border border-rose-100 rounded-[1.5rem] space-y-3">
                  <h4 className="text-sm font-extrabold text-slate-700 uppercase tracking-wider">📝 Session Topic</h4>
                  <textarea rows={3} placeholder="e.g., Chess Opening Theory, Endgame Practice"
                    value={indivNotes} onChange={e => setIndivNotes(e.target.value)}
                    className="w-full p-3.5 border border-rose-100 focus:border-rose-300 focus:ring-2 focus:ring-rose-50 rounded-2xl text-xs font-semibold bg-white outline-none resize-none transition-all" />
                </div>

                {/* Charge info */}
                <div className="p-5 bg-emerald-50/20 border border-emerald-100 rounded-3xl">
                  <label className="text-sm font-extrabold text-emerald-800 uppercase tracking-wider">Session Charge (₹) <span className="text-rose-500">*</span></label>
                  <input type="number" min="0" placeholder="e.g., 600"
                    className="mt-3 w-full px-4 py-3 border border-slate-200 focus:border-[#6366f1] focus:ring-2 focus:ring-indigo-100 rounded-2xl text-xs font-semibold bg-white outline-none transition-all" />
                  <p className="text-xs text-teal-600 font-semibold mt-2">Default rate shown is hourly charge. It automatically adjusts based on session duration. You can manually edit this amount.</p>
                </div>
              </form>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => setIsIndividualOpen(false)}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer">Cancel</button>
              <button type="submit" form="individual-form" disabled={submitting}
                className="px-5 py-2.5 bg-[#6366f1] hover:bg-[#4f46e5] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Create Individual Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── BATCH SESSIONS MODAL ──────────────────────────────────────────── */}
      {isBatchOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-3xl rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col" style={{ maxHeight: '85vh' }} data-lenis-prevent>
            <div className="px-6 py-4 bg-[#3b82f6] text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xl">📅</span>
                <div>
                  <h3 className="text-lg font-extrabold tracking-wide">Add Batch Sessions</h3>
                  <p className="text-[11px] text-blue-100 font-semibold">Schedule recurring sessions for your batch</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsBatchOpen(false)} className="p-1.5 hover:bg-white/10 rounded-xl text-blue-100 hover:text-white transition-all cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <form id="batch-form" onSubmit={handleCreateBatchSessions} className="space-y-5">
                {/* Batch + Coach selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 block">
                      🗄️ Training Batch *
                    </label>
                    <select value={batchModalBatchId} onChange={e => setBatchModalBatchId(e.target.value)}
                      className="w-full px-4 py-3 border border-slate-200 focus:border-[#3b82f6] focus:ring-2 focus:ring-blue-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                      <option value="">Select batch...</option>
                      {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 block">
                      👤 Session Coach *
                    </label>
                    <select value={batchModalCoachId} onChange={e => setBatchModalCoachId(e.target.value)}
                      className="w-full px-4 py-3 border border-slate-200 focus:border-[#3b82f6] focus:ring-2 focus:ring-blue-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all" required>
                      <option value="">Select Coach</option>
                      {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>

                {/* Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Timing Card */}
                  <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl space-y-3">
                    <h4 className="text-[12px] font-extrabold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock size={13} /> Session Timing
                    </h4>
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-blue-600 uppercase tracking-wide">Session Start Time</label>
                        <select value={batchModalStartTime} onChange={e => setBatchModalStartTime(e.target.value)}
                          className="w-full px-2 py-1.5 border border-blue-200 rounded-lg text-xs font-semibold bg-white cursor-pointer outline-none focus:border-blue-500 transition-all" required>
                          <option value="">Select Time</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                        {batchModalStartTime && <p className="text-[9px] text-blue-500 font-bold">{getDurationText(batchModalStartTime, batchModalEndTime)}</p>}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-blue-600 uppercase tracking-wide">Session End Time</label>
                        <select value={batchModalEndTime} onChange={e => setBatchModalEndTime(e.target.value)}
                          className="w-full px-2 py-1.5 border border-blue-200 rounded-lg text-xs font-semibold bg-white cursor-pointer outline-none focus:border-blue-500 transition-all" required>
                          <option value="">Select Time</option>
                          {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                        {batchModalEndTime && <p className="text-[9px] text-blue-500 font-bold">{getDurationText(batchModalStartTime, batchModalEndTime)}</p>}
                      </div>
                    </div>
                  </div>

                  {/* Date Range Card */}
                  <div className="p-4 bg-rose-50/70 border border-rose-100 rounded-2xl space-y-3">
                    <h4 className="text-[12px] font-extrabold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar size={13} /> Date Range
                    </h4>
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-rose-600 uppercase tracking-wide">From (DD/MM/YYYY)</label>
                        <input type="date" value={batchModalFromDate} onChange={e => setBatchModalFromDate(e.target.value)}
                          className="w-full px-2 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold bg-white outline-none focus:border-rose-500 transition-all" required />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-rose-600 uppercase tracking-wide">To (DD/MM/YYYY)</label>
                        <input type="date" value={batchModalToDate} onChange={e => setBatchModalToDate(e.target.value)}
                          className="w-full px-2 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold bg-white outline-none focus:border-rose-500 transition-all" required />
                      </div>
                    </div>
                  </div>

                  {/* Recurrence Card */}
                  <div className="p-4 bg-emerald-50/70 border border-emerald-100 rounded-2xl space-y-3">
                    <h4 className="text-[12px] font-extrabold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                      <RefreshCw size={13} /> Select days for recurrence
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
                        const isSelected = batchModalDays.includes(day);
                        return (
                          <button type="button" key={day} onClick={() => toggleBatchDay(day)}
                            className={cn('px-2.5 py-1.5 border rounded-lg text-[10px] font-black transition-all cursor-pointer',
                              isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50')}>
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Topic */}
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-[1.5rem] space-y-3">
                  <h4 className="text-sm font-extrabold text-slate-700 uppercase tracking-wider">📝 Topic / Default Title</h4>
                  <input type="text" placeholder="E.g. Endgame principles"
                    value={batchModalTopic} onChange={e => setBatchModalTopic(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-2xl text-xs font-semibold bg-white outline-none transition-all" />
                </div>
              </form>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => setIsBatchOpen(false)}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer">Cancel</button>
              <button type="submit" form="batch-form" disabled={submitting}
                className="px-5 py-2.5 bg-[#3b82f6] hover:bg-[#2563eb] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Create Batch Sessions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT SESSION MODAL ────────────────────────────────────────────── */}
      {isEditModalOpen && editingSession && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col" style={{ maxHeight: '85vh' }} data-lenis-prevent>
            <div className="px-6 py-4 bg-slate-950 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xl">✏️</span>
                <h3 className="text-lg font-extrabold tracking-wide">Edit Session Details</h3>
              </div>
              <button type="button" onClick={() => { setIsEditModalOpen(false); setEditingSession(null); }}
                className="p-1.5 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white transition-all cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <form id="edit-form" onSubmit={handleEditSession} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Assign Coach</label>
                  <select value={editCoach} onChange={e => setEditCoach(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 focus:border-slate-500 focus:ring-2 focus:ring-slate-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all">
                    <option value="">No coach assigned</option>
                    {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                {editingSession.type !== 'BATCH' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">Session Status</label>
                    <select value={editStatus} onChange={e => setEditStatus(e.target.value)}
                      className="w-full px-4 py-3 border border-slate-200 focus:border-slate-500 focus:ring-2 focus:ring-slate-100 rounded-2xl text-xs font-semibold bg-white cursor-pointer outline-none transition-all">
                      <option value="SCHEDULED">Scheduled</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">
                    {editingSession.type === 'BATCH' ? 'Session Topic / Syllabus' : 'Notes / Description'}
                  </label>
                  <textarea rows={4} placeholder="Write description here..."
                    value={editNotes} onChange={e => setEditNotes(e.target.value)}
                    className="w-full p-3.5 border border-slate-200 focus:border-slate-500 focus:ring-2 focus:ring-slate-100 rounded-2xl text-xs font-semibold bg-white outline-none resize-none transition-all" />
                </div>
              </form>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button type="button" onClick={() => { setIsEditModalOpen(false); setEditingSession(null); }}
                className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer">Cancel</button>
              <button type="submit" form="edit-form" disabled={submitting}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SessionsPage;
