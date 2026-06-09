import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  BookOpen, Clock, CheckCircle, Users, XCircle, Plus, 
  UserPlus, Trash2, ToggleLeft, ToggleRight, Edit,
  MoreVertical, Monitor, MapPin,
  Calendar, ChevronRight, Download, Loader2
} from 'lucide-react';
import { cn } from '../lib/utils';
import ScheduledAttendanceModal from '../components/ScheduledAttendanceModal';
import BatchDetailModal from '../components/BatchDetailModal';
import { useToast } from '../context/ToastContext';

interface Coach { id: string; name: string; email?: string; }
interface Batch {
  id: string; name: string; level: string; time_slot: string;
  capacity: number; coach_id: string; is_active: boolean; coaches?: Coach;
  mode: 'ONLINE' | 'OFFLINE'; is_trial: boolean;
  days: string[];
  student_count?: number;
}

interface Student {
  id: string; name: string; age: number; level: string;
  total_sessions: number; sessions_used: number;
  sessions_remaining: number | null;
  session_status: 'ACTIVE' | 'LOW' | 'EXHAUSTED' | 'NO_PACKAGE';
  phone: string; parent_name: string;
  batch_id?: string | null;
}
interface UnassignedStudent { id: string; name: string; level: string; }

// ── Session Status Badge ──
const SessionBadge: React.FC<{ status: string; remaining: number | null }> = ({ status, remaining }) => {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    ACTIVE:     { bg: 'bg-emerald-50 border-emerald-100', text: 'text-emerald-700', label: `${remaining} left` },
    LOW:        { bg: 'bg-amber-50 border-amber-100',    text: 'text-amber-700',    label: `${remaining} left ⚠` },
    EXHAUSTED:  { bg: 'bg-rose-50 border-rose-100',     text: 'text-rose-700',     label: 'Exhausted' },
    NO_PACKAGE: { bg: 'bg-slate-50 border-slate-200',   text: 'text-slate-400',    label: 'No Package' },
  };
  const c = config[status] || config.NO_PACKAGE;
  return <span className={cn('px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border', c.bg, c.text)}>{c.label}</span>;
};

// ═══════════════════════════════════════════
// MODALS
// ═══════════════════════════════════════════

interface CreateBatchModalProps {
  isOpen: boolean; onClose: () => void;
  newBatch: { name: string; level: string; time_slot: string; capacity: number; coach_id: string; mode: string; is_trial: boolean; days: string[] };
  setNewBatch: React.Dispatch<React.SetStateAction<{ name: string; level: string; time_slot: string; capacity: number; coach_id: string; mode: string; is_trial: boolean; days: string[] }>>;
  coaches: { id: string; name: string }[];
  onSubmit: () => void;
}
const CreateBatchModal: React.FC<CreateBatchModalProps> = ({ isOpen, onClose, newBatch, setNewBatch, coaches, onSubmit }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" data-lenis-prevent>
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-8 py-6 bg-slate-900 flex justify-between items-center text-white">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">Create New Batch</h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-0.5">Batch Details</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
        </div>
        <div className="p-8 space-y-6 overflow-y-auto max-h-[75vh]" data-lenis-prevent>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Name *</label>
            <input type="text" value={newBatch.name}
              onChange={e => setNewBatch(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all"
              placeholder="e.g. MON-WED ELITE BEGINNERS" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Student Level</label>
              <select value={newBatch.level} onChange={e => setNewBatch(prev => ({ ...prev, level: e.target.value }))}
                className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all appearance-none">
                <option>Beginner</option>
                <option>Adv Beginner</option>
                <option>Intermediate</option>
                <option>Semi-Advance</option>
                <option>Advance-A</option>
                <option>Advance-B</option>
                <option>Expert</option>
                <option>Master</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Maximum Students</label>
              <input type="number" value={newBatch.capacity}
                onChange={e => setNewBatch(prev => ({ ...prev, capacity: parseInt(e.target.value) || 10 }))}
                className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Online or Offline</label>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setNewBatch(prev => ({ ...prev, mode: 'ONLINE' }))}
                  className={cn(
                    "py-4 rounded-2xl border-2 font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all",
                    newBatch.mode === 'ONLINE' ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                  )}
                >
                  <Monitor size={16} /> Online
                </button>
                <button 
                  onClick={() => setNewBatch(prev => ({ ...prev, mode: 'OFFLINE' }))}
                  className={cn(
                    "py-4 rounded-2xl border-2 font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all",
                    newBatch.mode === 'OFFLINE' ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                  )}
                >
                  <MapPin size={16} /> Offline
                </button>
              </div>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Timing</label>
            <input type="text" value={newBatch.time_slot}
              onChange={e => setNewBatch(prev => ({ ...prev, time_slot: e.target.value }))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all"
              placeholder="e.g. 17:00 - 18:00 IST" />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3 block">Days of Week</label>
            <div className="flex flex-wrap gap-2">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                const isActive = newBatch.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setNewBatch(prev => ({
                        ...prev,
                        days: isActive ? prev.days.filter(d => d !== day) : [...prev.days, day]
                      }));
                    }}
                    className={cn(
                      "px-4 py-2 rounded-xl text-[10px] font-bold border transition-all uppercase tracking-tight",
                      isActive ? "bg-slate-900 border-slate-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400 hover:border-blue-400"
                    )}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Select Coach</label>
            <select value={newBatch.coach_id} onChange={e => setNewBatch(prev => ({ ...prev, coach_id: e.target.value }))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all">
              <option value="">No Coach Assigned</option>
              {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button onClick={onSubmit}
            className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 mt-4">
            Create Batch
          </button>
        </div>
      </div>
    </div>
  );
};

interface MembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedBatch: Batch | null;
  batchMembers: Student[];
  membersLoading: boolean;
  onOpenEnroll: () => void;
  onRemoveStudent: (id: string) => void;
}

const MembersModal: React.FC<MembersModalProps> = ({ isOpen, onClose, selectedBatch, batchMembers, membersLoading, onOpenEnroll, onRemoveStudent }) => {
  if (!isOpen || !selectedBatch) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-lenis-prevent>
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-2xl w-full overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col border border-slate-100">
        <div className="px-10 py-8 bg-slate-900 flex justify-between items-center text-white shrink-0 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full -mr-16 -mt-16 blur-2xl" />
          <div className="relative">
            <h3 className="text-xl font-bold tracking-tight uppercase italic">{selectedBatch.name}</h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-1">{batchMembers.length} Students in Batch</p>
          </div>
          <div className="flex items-center gap-3 relative">
            <button onClick={onOpenEnroll} className="px-6 py-3 bg-blue-600 text-white rounded-[1.25rem] text-[10px] font-bold uppercase tracking-widest hover:bg-blue-700 transition-all flex items-center gap-2 shadow-xl shadow-blue-600/20">
              <UserPlus size={16} /> Add Student
            </button>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
          </div>
        </div>
        <div className="p-8 overflow-y-auto flex-1" data-lenis-prevent>
          {membersLoading ? (
            <div className="text-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-900 mx-auto"></div></div>
          ) : batchMembers.length === 0 ? (
            <div className="text-center py-20 flex flex-col items-center">
              <Users className="text-slate-100 mb-6" size={64} />
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em]">No Students Added</p>
              <button onClick={onOpenEnroll} className="mt-6 px-8 py-3.5 bg-slate-50 text-slate-900 border border-slate-100 rounded-[1.25rem] text-[10px] font-bold uppercase tracking-widest hover:bg-slate-100 transition-all">
                Add Students
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {batchMembers.map((member: Student) => (
                <div key={member.id} className="flex items-center justify-between p-5 bg-white rounded-[1.5rem] border border-slate-50 hover:border-slate-200 transition-all shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-[1rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-0.5 shadow-lg shadow-blue-600/10">
                      <div className="w-full h-full rounded-[0.8rem] bg-white flex items-center justify-center text-blue-600 text-sm font-bold uppercase italic">
                        {member.name.charAt(0)}
                      </div>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 tracking-tight leading-none">{member.name}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1.5">{member.level} • AGE {member.age || 'XX'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <SessionBadge status={member.session_status} remaining={member.sessions_remaining} />
                    <button onClick={() => onRemoveStudent(member.id)} className="p-3 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all" title="Remove">
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  unassignedStudents: UnassignedStudent[];
  onEnroll: (id: string) => void;
}

const EnrollModal: React.FC<EnrollModalProps> = ({ isOpen, onClose, unassignedStudents, onEnroll }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4" data-lenis-prevent>
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col border border-slate-100">
        <div className="px-8 py-6 bg-blue-600 flex justify-between items-center text-white shrink-0">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">Add Student to this Batch</h3>
            <p className="text-[10px] text-blue-200 font-bold tracking-[0.2em] uppercase mt-0.5">Students without Batch</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
        </div>
        <div className="p-6 max-h-96 overflow-y-auto space-y-3" data-lenis-prevent>
          {unassignedStudents.length === 0 ? (
            <div className="text-center py-16">
              <CheckCircle className="mx-auto text-emerald-300 mb-4" size={48} />
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em]">All Students Assigned</p>
            </div>
          ) : (
            unassignedStudents.map((student: UnassignedStudent) => (
              <div key={student.id} className="flex items-center justify-between p-5 bg-slate-50/50 rounded-[1.5rem] border border-slate-100">
                <div>
                  <p className="font-bold text-slate-900 text-sm tracking-tight">{student.name}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">{student.level || 'Beginner'}</p>
                </div>
                <button onClick={() => onEnroll(student.id)}
                  className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-black transition-all active:scale-95 shadow-lg shadow-slate-900/10">
                  Add to Batch
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const EditBatchModal: React.FC<{
  isOpen: boolean; onClose: () => void;
  batch: Batch; setBatch: React.Dispatch<React.SetStateAction<Batch | null>>;
  coaches: Coach[]; onSubmit: () => void;
}> = ({ isOpen, onClose, batch, setBatch, coaches, onSubmit }) => {
  if (!isOpen || !batch) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-10 py-7 bg-slate-900 flex justify-between items-center text-white">
          <div>
            <h3 className="text-lg font-bold tracking-tight uppercase italic">Edit Batch Details</h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-1">{batch.name}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
        </div>
        <div className="p-8 space-y-6 overflow-y-auto max-h-[75vh]" data-lenis-prevent>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Name</label>
            <input type="text" value={batch.name}
              onChange={e => setBatch((prev) => (prev ? { ...prev, name: e.target.value } : null))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Student Level</label>
              <select value={batch.level} onChange={e => setBatch((prev) => (prev ? { ...prev, level: e.target.value } : null))}
                className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all appearance-none">
                <option>Beginner</option>
                <option>Adv Beginner</option>
                <option>Intermediate</option>
                <option>Semi-Advance</option>
                <option>Advance-A</option>
                <option>Advance-B</option>
                <option>Expert</option>
                <option>Master</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Maximum Students</label>
              <input type="number" value={batch.capacity}
                onChange={e => setBatch((prev) => (prev ? { ...prev, capacity: parseInt(e.target.value) || 10 } : null))}
                className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Timing</label>
            <input type="text" value={batch.time_slot}
              onChange={e => setBatch((prev) => (prev ? { ...prev, time_slot: e.target.value } : null))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3 block">Days of Week</label>
            <div className="flex flex-wrap gap-2">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                const isActive = (batch.days || []).includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setBatch((prev) => (prev ? {
                        ...prev,
                        days: isActive ? (prev.days || []).filter((d: string) => d !== day) : [...(prev.days || []), day]
                      } : null));
                    }}
                    className={cn(
                      "px-4 py-2 rounded-xl text-[10px] font-bold border transition-all uppercase",
                      isActive ? "bg-slate-900 border-slate-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400 hover:border-blue-400"
                    )}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Assigned Coach</label>
            <select value={batch.coach_id} onChange={e => setBatch((prev) => (prev ? { ...prev, coach_id: e.target.value } : null))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all">
              <option value="">Not Assigned</option>
              {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button onClick={onSubmit}
            className="w-full py-5 bg-slate-900 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-slate-900/10 hover:bg-black transition-all active:scale-95 mt-4">
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════

const BatchesPage: React.FC = () => {
  const { role, academy, user } = useAuth();
  const [filterMode, setFilterMode] = useState<'my' | 'all'>(role === 'Coach' ? 'my' : 'all');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const { toast } = useToast();
  
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [newBatch, setNewBatch] = useState({ name: '', level: 'Beginner', time_slot: '', capacity: 10, coach_id: '', mode: 'ONLINE', is_trial: false, days: [] as string[] });
  const [coaches, setCoaches] = useState<Coach[]>([]);

  const [isMembersOpen, setIsMembersOpen] = useState<boolean>(false);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [batchMembers, setBatchMembers] = useState<Student[]>([]);
  const [membersLoading, setMembersLoading] = useState<boolean>(false);

  const [isAttendanceOpen, setIsAttendanceOpen] = useState<boolean>(false);
  const [isEnrollOpen, setIsEnrollOpen] = useState<boolean>(false);
  const [unassignedStudents, setUnassignedStudents] = useState<UnassignedStudent[]>([]);

  const [dayFilter, setDayFilter] = useState<string>('All');
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportRange, setExportRange] = useState<{start: string, end: string}>({ start: '', end: '' });
  const [exportBatch, setExportBatch] = useState<{id: string, name: string} | null>(null);

  const loadBatches = useCallback(async () => {
    if (!academy) return;
    try {
      setLoading(true); 
      const data: Batch[] = await fetchWithAuth('/batches');
      setBatches(data || []);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'Batch load failed', 'error'); }
    finally { setLoading(false); }
  }, [academy, toast]);

  const loadCoaches = useCallback(async () => {
    try { const data: Coach[] = await fetchWithAuth('/coaches'); setCoaches(data || []); }
    catch {
      // Failed to load coaches
    }
  }, []);

  useEffect(() => { if (academy) { loadBatches(); loadCoaches(); } }, [academy, loadBatches, loadCoaches]);

  const notify = (msg: string) => { toast(msg, 'success');   };
  const fail = (msg: string) => { toast(msg, 'error'); };

  const handleCreateBatch = async () => {
    if (!newBatch.name.trim()) { fail('Batch name is required'); return; }
    try {
      await fetchWithAuth('/batches', { method: 'POST', body: JSON.stringify(newBatch) });
      notify(`Batch "${newBatch.name}" created successfully!`);
      setIsCreateOpen(false);
      setNewBatch({ name: '', level: 'Beginner', time_slot: '', capacity: 10, coach_id: '', mode: 'ONLINE', is_trial: false, days: [] });
      loadBatches();
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleExportAttendance = async () => {
    if (!exportBatch) return;
    try {
      setExporting(exportBatch.id);
      let url = `/attendance/export?batch_id=${exportBatch.id}`;
      if (exportRange.start) url += `&start_date=${exportRange.start}`;
      if (exportRange.end) url += `&end_date=${exportRange.end}`;
      
      const res: Response = await fetchWithAuth(url, { isBlob: true });
      
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `Attendance_${exportBatch.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      
      toast('Attendance report downloaded', 'success');
      setIsExportModalOpen(false);
      setExportBatch(null);
      setActiveMenu(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export attendance';
      fail(msg);
    } finally {
      setExporting(null);
    }
  };

  const handleUpdateBatch = async () => {
    if (!editingBatch || !editingBatch.name.trim()) return;
    try {
      const updateData = { ...editingBatch };
      delete (updateData as any).coaches;
      await fetchWithAuth(`/batches/${editingBatch.id}`, { 
        method: 'PUT', 
        body: JSON.stringify(updateData) 
      });
      notify('Class details updated');
      setIsEditOpen(false);
      loadBatches();
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleToggleBatch = async (batch: Batch) => {
    try {
      await fetchWithAuth(`/batches/${batch.id}/toggle`, { method: 'PATCH' });
      notify(`Class status updated`);
      loadBatches();
      setActiveMenu(null);
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    if (!confirm(`Delete this batch permanently?`)) return;
    try {
      await fetchWithAuth(`/batches/${batch.id}`, { method: 'DELETE' });
      notify('Batch deleted');
      loadBatches();
      setActiveMenu(null);
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleViewMembers = async (batch: Batch, openModal = true) => {
    try {
      setSelectedBatch(batch); setMembersLoading(true);
      const data: Student[] = await fetchWithAuth(`/batches/${batch.id}/members`);
      setBatchMembers(data || []); 
      if (openModal) setIsMembersOpen(true);
    } catch { fail('Failed to load student list'); }
    finally { setMembersLoading(false); }
  };

  const handleOpenEnroll = async () => {
    try {
      const all: Student[] = await fetchWithAuth('/students');
      setUnassignedStudents((all || []).filter(s => !s.batch_id));
      setIsEnrollOpen(true);
    } catch { fail('Student database load failed'); }
  };

  const handleEnrollStudent = async (studentId: string) => {
    if (!selectedBatch) return;
    try {
      await fetchWithAuth(`/students/${studentId}`, {
        method: 'PUT', body: JSON.stringify({ batch_id: selectedBatch.id })
      });
      notify('Student added to batch');
      const updated: Student[] = await fetchWithAuth(`/batches/${selectedBatch.id}/members`);
      setBatchMembers(updated || []);
      setUnassignedStudents(prev => prev.filter(s => s.id !== studentId));
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleRemoveStudent = async (studentId: string) => {
    if (!selectedBatch) return;
    try {
      await fetchWithAuth(`/students/${studentId}/batch`, { method: 'PUT', body: JSON.stringify({ batch_id: null }) });
      setBatchMembers(prev => prev.filter(s => s.id !== studentId));
      notify('Student removed from batch');
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const filteredBatches = batches.filter(b => {
    let matchesMode = true;
    if (filterMode === 'my' && user?.email) {
      matchesMode = b.coaches?.email === user.email;
    }
    
    let matchesDay = true;
    if (dayFilter !== 'All') {
      if (dayFilter === 'Weekend') matchesDay = (b.days || []).includes('Saturday') || (b.days || []).includes('Sunday');
      else matchesDay = (b.days || []).includes(dayFilter);
    }
    
    return matchesMode && matchesDay;
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {/* Premium Header */}
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <BookOpen size={20} strokeWidth={2.5} />
            </div>
            Batches Directory
          </h1>
          {!loading && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-blue-100 bg-blue-50 text-blue-600">
              {batches.length} Total
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {(role === 'Coach' || role === 'Admin' || role === 'Owner') && (
            <div className="flex bg-slate-100 p-0.5 rounded-lg mr-1">
              <button onClick={() => setFilterMode('my')} className={cn("px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest transition-all", filterMode === 'my' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>My</button>
              <button onClick={() => setFilterMode('all')} className={cn("px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest transition-all", filterMode === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>All</button>
            </div>
          )}
          {(role === 'Owner' || role === 'Admin' || role === 'Coach') && (
            <button onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md">
              <Plus size={14} /> 
              New Batch
            </button>
          )}
        </div>
      </header>

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar: Search and Filters */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex bg-slate-200/50 p-1 rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-hide">
            {['All', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(f => (
              <button 
                key={f}
                onClick={() => setDayFilter(f)}
                className={cn(
                  "px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center whitespace-nowrap",
                  dayFilter === f ? "bg-white text-blue-600 shadow-sm border border-slate-100" : "text-slate-500 hover:text-slate-700"
                )}
              >
                {f.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 hidden lg:block">
            {filteredBatches.length} batch{filteredBatches.length !== 1 ? 'es' : ''} filtered
          </div>
        </div>

        {/* Table Data */}
        <div className="overflow-x-auto min-h-[300px]" data-lenis-prevent>
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">S.No</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Batch Name</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Coach</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Students Size</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-8" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-48" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-md w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                      <BookOpen size={20} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">No Batches Found</p>
                    <p className="text-xs text-slate-500 mt-1">Add a new batch to start scheduling classes.</p>
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch, idx) => {
                  const isLastRows = idx >= filteredBatches.length - 2 && filteredBatches.length > 3;
                  return (
                    <tr key={batch.id} className={cn(
                      "hover:bg-slate-50/80 transition-colors group",
                      !batch.is_active && "opacity-60 bg-slate-50/30"
                    )}>
                      <td className="px-5 py-3">
                        <span className="text-xs font-bold text-slate-400 italic">{(idx + 1).toString().padStart(2, '0')}</span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-bold text-slate-900">{batch.name}</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Clock size={11} className="text-blue-500" />
                            <span className="text-[10px] font-semibold text-slate-500">
                              {batch.time_slot || 'ASYNC'} • {(batch.days || []).join(', ')}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-500 uppercase">
                            {(batch.coaches?.name || 'TBD').charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-slate-700">
                            {batch.coaches?.name || 'Not Assigned'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-semibold text-slate-700">
                          {batch.student_count || 0} / {batch.capacity}
                        </span>
                        {!batch.is_active && (
                          <span className="ml-2 inline-flex items-center px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[8px] font-bold uppercase tracking-widest border border-rose-100">
                            Closed
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right relative">
                        <button 
                          onClick={() => setActiveMenu(activeMenu === batch.id ? null : batch.id)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenu === batch.id && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                            <div className={cn(
                              "absolute right-8 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left",
                              isLastRows ? "bottom-0 mb-8 origin-bottom-right" : "top-2 mt-0 origin-top-right"
                            )}>
                              <button 
                                onClick={() => { setSelectedBatch(batch); handleViewMembers(batch, false).then(() => { setIsDetailOpen(true); setActiveMenu(null); }); }}
                                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                              >
                                <ChevronRight size={14} className="text-slate-400" />
                                View Students
                              </button>
                              <button 
                                onClick={() => { setEditingBatch(batch); setIsEditOpen(true); setActiveMenu(null); }}
                                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                              >
                                <Edit size={14} className="text-slate-400" />
                                Edit Batch
                              </button>
                              <button 
                                onClick={() => { setSelectedBatch(batch); setIsAttendanceOpen(true); setActiveMenu(null); }}
                                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                              >
                                <Calendar size={14} className="text-emerald-500" />
                                Attendance
                              </button>
                              <button 
                                onClick={() => { setExportBatch({id: batch.id, name: batch.name}); setIsExportModalOpen(true); setActiveMenu(null); }}
                                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                              >
                                <Download size={14} className="text-slate-400" />
                                Download Report
                              </button>
                              <div className="h-px bg-slate-100 my-1 mx-2" />
                              <button 
                                onClick={() => handleToggleBatch(batch)}
                                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-amber-600 hover:bg-amber-50 flex items-center gap-2 transition-colors"
                              >
                                {batch.is_active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                                {batch.is_active ? 'Close Batch' : 'Open Batch'}
                              </button>
                              {(role === 'Admin' || role === 'Owner') && (
                                <button 
                                  onClick={() => handleDeleteBatch(batch)}
                                  className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                                >
                                  <Trash2 size={14} />
                                  Delete
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Meta */}
      <div className="flex items-center justify-between px-12 py-8 bg-slate-900 rounded-[2.5rem] text-white shadow-2xl shadow-slate-900/20">
        <div className="flex items-center gap-6">
          <div className="flex flex-col">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total Batches</span>
            <span className="text-xl font-bold italic">{batches.length}</span>
          </div>
          <div className="w-px h-8 bg-slate-800" />
          <div className="flex flex-col">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Open Batches</span>
            <span className="text-xl font-bold italic">{batches.filter(b => b.is_active).length}</span>
          </div>
        </div>
        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] italic">
          Academy Management System v4.0
        </div>
      </div>

      {/* Modals */}
      <CreateBatchModal
        isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)}
        newBatch={newBatch} setNewBatch={setNewBatch}
        coaches={coaches} onSubmit={handleCreateBatch}
      />
      {editingBatch && (
        <EditBatchModal
          isOpen={isEditOpen} onClose={() => setIsEditOpen(false)}
          batch={editingBatch} setBatch={setEditingBatch}
          coaches={coaches} onSubmit={handleUpdateBatch}
        />
      )}
      {selectedBatch && (
        <ScheduledAttendanceModal
          isOpen={isAttendanceOpen}
          onClose={() => setIsAttendanceOpen(false)}
          batch={selectedBatch}
          students={batchMembers}
          onSuccess={() => {
            handleViewMembers(selectedBatch);
          }}
        />
      )}
      <MembersModal
        isOpen={isMembersOpen} onClose={() => setIsMembersOpen(false)}
        selectedBatch={selectedBatch} batchMembers={batchMembers}
        membersLoading={membersLoading}
        onOpenEnroll={handleOpenEnroll} onRemoveStudent={handleRemoveStudent}
      />
      <EnrollModal
        isOpen={isEnrollOpen} onClose={() => setIsEnrollOpen(false)}
        unassignedStudents={unassignedStudents} onEnroll={handleEnrollStudent}
      />
      {isExportModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300 overflow-hidden">
            <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold tracking-tight uppercase italic">Export Attendance</h3>
                <p className="text-[10px] text-slate-400 font-bold tracking-[0.2em] uppercase mt-0.5">{exportBatch?.name}</p>
              </div>
              <button onClick={() => setIsExportModalOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Start Date</label>
                  <input type="date" value={exportRange.start} onChange={e => setExportRange(prev => ({ ...prev, start: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">End Date</label>
                  <input type="date" value={exportRange.end} onChange={e => setExportRange(prev => ({ ...prev, end: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 italic">Leave dates empty to export all records.</p>
              <button 
                onClick={handleExportAttendance}
                disabled={!!exporting}
                className="w-full py-4 bg-blue-600 text-white font-bold text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-3"
              >
                {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {exporting ? 'Generating...' : 'Download Excel'}
              </button>
            </div>
          </div>
        </div>
      )}
      {isDetailOpen && selectedBatch && (
        <BatchDetailModal 
          batch={selectedBatch}
          members={batchMembers}
          onClose={() => setIsDetailOpen(false)}
          onEnroll={handleOpenEnroll}
          onRemoveStudent={handleRemoveStudent}
          academy={academy}
        />
      )}
    </div>
  );
};

export default BatchesPage;
