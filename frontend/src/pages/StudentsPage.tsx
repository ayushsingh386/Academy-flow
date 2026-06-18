import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Search, Users, Plus, Edit2, 
  Trash2, X,
  MoreVertical, ExternalLink, Upload, 
  RefreshCw, Archive
} from 'lucide-react';
import { cn } from '../lib/utils';
import { fetchWithAuth, getCachedData } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import AddStudentModal from '../components/AddStudentModal';
import ImportStudentsModal from '../components/ImportStudentsModal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

interface Student {
  id: string;
  name: string;
  age: number;
  rating: number;
  level: string;
  parent_name?: string;
  phone?: string;
  email?: string;
  batches?: { name: string };
  coaches?: { name: string };
  lichess_username?: string | null;
  lichess_rating_rapid?: number | null;
  lichess_rating_blitz?: number | null;
  fide_id?: string | null;
  scholarship_amount?: number | null;
  discount_type?: string | null;
  batch_id?: string | null;
  coach_id?: string | null;
  branch_id?: string | null;
  createdAt: string;
  is_archived?: boolean;
}

// ── Edit Modal
interface EditStudentModalProps {
  student: Student | null;
  onClose: () => void;
  onSuccess: () => void;
}
const EditStudentModal: React.FC<EditStudentModalProps> = ({ student, onClose, onSuccess }) => {
  const [form, setForm] = useState({
    name: '', age: '', rating: '', level: 'Beginner',
    parent_name: '', phone: '', email: '', lichess_username: '', fide_id: '',
    batch_id: '', coach_id: '', branch_id: '', scholarship_amount: '0', discount_type: 'NONE'
  });
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (student) {
      setForm({
        name: student.name || '',
        age: String(student.age || ''),
        rating: String(student.rating || '800'),
        level: student.level || 'Beginner',
        parent_name: student.parent_name || '',
        phone: student.phone || '',
        email: student.email || '',
        lichess_username: student.lichess_username || '',
        fide_id: student.fide_id || '',
        batch_id: student.batch_id || '',
        coach_id: student.coach_id || '',
        branch_id: student.branch_id || '',
        scholarship_amount: String(student.scholarship_amount || '0'),
        discount_type: student.discount_type || 'NONE',
      });

      // Fetch batches and coaches and branches
      fetchWithAuth('/batches').then(data => setBatches(data || [])).catch(console.error);
      fetchWithAuth('/coaches').then(data => setCoaches(data || [])).catch(console.error);
      fetchWithAuth('/branches').then(data => setBranches(data || [])).catch(console.error);
    }
  }, [student]);

  if (!student) return null;

  const handleSave = async () => {
    if (!form.name.trim()) { toast('Name required', 'error'); return; }
    setSaving(true); 
    try {
      await fetchWithAuth(`/students/${student.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...form,
          age: form.age ? parseInt(form.age) : null,
          rating: form.rating ? parseInt(form.rating) : 800,
          batch_id: form.batch_id || null,
          coach_id: form.coach_id || null,
          branch_id: form.branch_id || null,
          scholarship_amount: parseFloat(form.scholarship_amount || '0'),
        }),
      });
      onSuccess(); onClose();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={onClose}>
      <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300 overflow-hidden border border-slate-100" onClick={e => e.stopPropagation()}>
        <div className="px-10 py-8 bg-slate-900 flex justify-between items-center text-white shrink-0">
          <div>
            <h3 className="text-xl font-bold italic uppercase tracking-tight">Edit Information</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">Details</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-white custom-scrollbar" data-lenis-prevent>
          <div className="grid grid-cols-1 gap-5">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Student Name</label>
              <input type="text" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all" />
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Age</label>
                <input type="number" value={form.age} onChange={e => setForm(prev => ({ ...prev, age: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Level</label>
                <select value={form.level} onChange={e => setForm(prev => ({ ...prev, level: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none">
                  {['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'].map(l => <option key={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Parent Name</label>
              <input type="text" value={form.parent_name} onChange={e => setForm(prev => ({ ...prev, parent_name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Phone / WhatsApp</label>
                <input type="tel" value={form.phone} onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email</label>
                <input type="email" value={form.email} onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Lichess Username</label>
                <input type="text" value={form.lichess_username} onChange={e => setForm(prev => ({ ...prev, lichess_username: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">FIDE Rating</label>
                <input type="number" value={form.rating} onChange={e => setForm(prev => ({ ...prev, rating: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-50 space-y-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Assign Branch</label>
                <select value={form.branch_id} onChange={e => setForm(prev => ({ ...prev, branch_id: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-blue-50/50 border border-blue-100/50 rounded-2xl font-bold text-sm outline-none">
                  <option value="">No Branch Assigned</option>
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Assign Batch</label>
                  <select value={form.batch_id} onChange={e => setForm(prev => ({ ...prev, batch_id: e.target.value }))}
                    className="w-full px-5 py-3.5 bg-blue-50/50 border border-blue-100/50 rounded-2xl font-bold text-sm outline-none">
                    <option value="">No Batch Assigned</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Assign Coach</label>
                  <select value={form.coach_id} onChange={e => setForm(prev => ({ ...prev, coach_id: e.target.value }))}
                    className="w-full px-5 py-3.5 bg-blue-50/50 border border-blue-100/50 rounded-2xl font-bold text-sm outline-none">
                    <option value="">No Coach Assigned</option>
                    {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5 p-5 bg-blue-50/30 rounded-2xl border border-blue-100/30">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Fees Discount</label>
                  <input type="number" value={form.scholarship_amount} onChange={e => setForm(prev => ({ ...prev, scholarship_amount: e.target.value }))}
                    className="w-full px-5 py-3.5 bg-white border border-blue-100 rounded-2xl font-bold text-sm outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-blue-600 uppercase tracking-widest ml-1">Discount Type</label>
                  <select value={form.discount_type} onChange={e => setForm(prev => ({ ...prev, discount_type: e.target.value }))}
                    className="w-full px-5 py-3.5 bg-white border border-blue-100 rounded-2xl font-bold text-sm outline-none">
                    <option value="NONE">None</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (₹)</option>
                    <option value="SCHOLARSHIP">Full Scholarship</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">FIDE ID</label>
                <input type="text" value={form.fide_id} onChange={e => setForm(prev => ({ ...prev, fide_id: e.target.value }))}
                  placeholder="FIDE ID Number"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
            </div>
          </div>
        </div>
        <div className="px-10 py-8 bg-slate-50 flex gap-4 shrink-0">
          <button onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-xl shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50 transition-all active:scale-95">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Quick Assign Modal
const QuickAssignModal: React.FC<{
  student: Student;
  type: 'coach' | 'batch';
  onClose: () => void;
  onSuccess: () => void;
}> = ({ student, type, onClose, onSuccess }) => {
  const [items, setItems] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState(
    type === 'coach' ? student.coach_id || '' : student.batch_id || ''
  );
  const { toast } = useToast();

  useEffect(() => {
    const endpoint = type === 'coach' ? '/coaches' : '/batches';
    fetchWithAuth(endpoint)
      .then(data => setItems(data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [type]);

  const handleAssign = async () => {
    setSaving(true);
    try {
      const body = type === 'coach' ? { coach_id: selectedId || null } : { batch_id: selectedId || null };
      await fetchWithAuth(`/students/${student.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      onSuccess();
      onClose();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Assignment failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={onClose}>
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-sm flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 border border-slate-100" onClick={e => e.stopPropagation()}>
        <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold uppercase tracking-tight italic">Quick Assign</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{type}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={20} /></button>
        </div>
        
        <div className="p-8 space-y-6">
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-lg">
              {student.name[0]}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">{student.name}</p>
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{student.level}</p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Select {type === 'coach' ? 'Coach' : 'Batch'}</label>
            {loading ? (
              <div className="h-12 bg-slate-50 rounded-2xl animate-pulse" />
            ) : (
              <div className="relative group">
                 <select 
                  value={selectedId} 
                  onChange={e => setSelectedId(e.target.value)}
                  className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:ring-4 focus:ring-blue-50 transition-all appearance-none cursor-pointer"
                >
                  <option value="">No {type === 'coach' ? 'Coach' : 'Batch'} Assigned</option>
                  {items.map(item => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-hover:text-blue-600 transition-colors">
                  <Plus size={14} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="p-8 pt-0 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3.5 px-4 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all">Cancel</button>
          <button 
            onClick={handleAssign}
            disabled={saving}
            className="flex-[1.5] py-3.5 px-4 bg-blue-600 text-white rounded-2xl font-bold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 disabled:opacity-50 transition-all"
          >
            {saving ? 'Updating...' : `Assign ${type === 'coach' ? 'Coach' : 'Batch'}`}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main StudentsPage
const StudentsPage: React.FC = () => {
  const { academy, role } = useAuth();

  const cachedActive = getCachedData<Student[]>('/students');
  const cachedArchived = getCachedData<Student[]>('/students/archived');
  
  const initialStudents = cachedActive ? [
    ...cachedActive.map((s: any) => ({ ...s, is_archived: false })),
    ...(cachedArchived || []).map((s: any) => ({ ...s, is_archived: true }))
  ] : [];

  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [loading, setLoading] = useState(!cachedActive);
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const { toast } = useToast();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [assigningMode, setAssigningMode] = useState<{ student: Student; type: 'coach' | 'batch' } | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadStudents = useCallback(async () => {
    try {
      if (!getCachedData('/students')) {
        setLoading(true); 
      }
      const [activeData, archivedData] = await Promise.all([
        fetchWithAuth('/students'),
        fetchWithAuth('/students/archived').catch(() => [])
      ]);
      const combined = [
        ...(activeData || []).map((s: any) => ({ ...s, is_archived: false })),
        ...(archivedData || []).map((s: any) => ({ ...s, is_archived: true }))
      ];
      setStudents(combined);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { if (academy) loadStudents(); }, [academy, loadStudents]);

  const handleDelete = async (student: Student) => {
    if (!window.confirm(`Delete ${student.name}'s record permanently?`)) return;
    try {
      await fetchWithAuth(`/students/${student.id}`, { method: 'DELETE' });
      loadStudents(); setActiveMenu(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const handleArchive = async (student: Student) => {
    if (!window.confirm(`Archive ${student.name}? They will be removed from their batch and stop receiving updates.`)) return;
    try {
      await fetchWithAuth(`/students/${student.id}/archive`, { method: 'PATCH' });
      loadStudents(); setActiveMenu(null);
      toast(`${student.name} archived successfully`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const handleRestore = async (student: Student) => {
    try {
      await fetchWithAuth(`/students/${student.id}/restore`, { method: 'PATCH' });
      loadStudents(); setActiveMenu(null);
      toast(`${student.name} restored successfully`, 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const filteredStudents = useMemo(() => {
    const modeFiltered = students.filter(s => {
      if (viewMode === 'active') return !s.is_archived;
      if (viewMode === 'archived') return s.is_archived;
      return true;
    });
    if (!searchTerm) return modeFiltered;
    const lower = searchTerm.toLowerCase();
    return modeFiltered.filter(s =>
      s.name.toLowerCase().includes(lower) ||
      (s.batches?.name && s.batches.name.toLowerCase().includes(lower))
    );
  }, [students, searchTerm, viewMode]);

  const getLevelBadge = (level: string) => {
    switch(level) {
      case 'Beginner': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'Intermediate': return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'Advanced': return 'bg-amber-50 text-amber-700 border-amber-100';
      case 'Expert': case 'Elite': return 'bg-purple-50 text-purple-700 border-purple-100';
      default: return 'bg-slate-50 text-slate-500 border-slate-100';
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {editingStudent && (
        <EditStudentModal
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSuccess={loadStudents}
        />
      )}

      {assigningMode && (
        <QuickAssignModal
          student={assigningMode.student}
          type={assigningMode.type}
          onClose={() => setAssigningMode(null)}
          onSuccess={loadStudents}
        />
      )}
      
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <Users size={20} strokeWidth={2.5} />
            </div>
            Student Directory
          </h1>
          {!loading && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-blue-100 bg-blue-50 text-blue-600">
              {students.filter(s => !s.is_archived).length} Enrolled
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {(role === 'Admin' || role === 'Owner') && (
            <>
              <button 
                onClick={() => setIsImportModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 text-xs bg-indigo-50 text-indigo-600 rounded-lg font-bold hover:bg-indigo-100 transition-all border border-indigo-100 shadow-sm"
              >
                <Upload size={14} /> 
                Import CSV
              </button>
              <button 
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md"
              >
                <Plus size={14} /> 
                Add Student
              </button>
            </>
          )}
          <button 
            onClick={loadStudents}
            className="p-2 bg-white text-slate-400 hover:text-blue-600 rounded-lg border border-slate-200 shadow-sm transition-all"
            aria-label="Refresh students"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </header>

      <AddStudentModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSuccess={() => { loadStudents(); setIsAddModalOpen(false); }} />
      {isImportModalOpen && <ImportStudentsModal isOpen onClose={() => setIsImportModalOpen(false)} onSuccess={() => { loadStudents(); setIsImportModalOpen(false); }} />}

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar: View Mode and Search */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-slate-200/50 rounded-lg w-full sm:w-auto">
             {(['active', 'archived'] as const).map(mode => (
                <button 
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center",
                    viewMode === mode 
                      ? "bg-white text-blue-600 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                  )}
                >
                  {mode}
                </button>
             ))}
          </div>

          <div className="relative w-full sm:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500" size={14} />
            <input 
              type="text" 
              placeholder="Search student..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all font-medium placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Table Data */}
        <div className="overflow-x-auto min-h-[300px]" data-lenis-prevent>
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Student Name</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Level</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Batch</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Coach</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-20" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-20" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-16" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-md w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                      <Users size={20} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">No Students Found</p>
                    <p className="text-xs text-slate-500 mt-1">Adjust filters or create a new student record.</p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, idx) => {
                  const isLastRows = idx >= filteredStudents.length - 2 && filteredStudents.length > 3;
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/students/${student.id}`)}>
                          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs shrink-0">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{student.name}</span>
                            <span className="text-[10px] text-slate-400 block font-medium">Age: {student.age || 'N/A'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider border", getLevelBadge(student.level))}>
                          {student.level}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <button 
                          onClick={() => role !== 'Coach' && setAssigningMode({ student, type: 'batch' })}
                          className={cn(
                            "group flex items-center gap-1 hover:bg-slate-50 px-2 py-1 rounded-lg border border-transparent hover:border-slate-100 transition-all",
                            role === 'Coach' && "cursor-default hover:bg-transparent hover:border-transparent"
                          )}
                        >
                          {student.batches?.name ? (
                            <span className="text-xs font-semibold text-slate-700">{student.batches.name}</span>
                          ) : (
                            <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">{role === 'Coach' ? 'No Batch' : '+ Batch'}</span>
                          )}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <button 
                          onClick={() => role !== 'Coach' && setAssigningMode({ student, type: 'coach' })}
                          className={cn(
                            "group flex items-center gap-1 hover:bg-slate-50 px-2 py-1 rounded-lg border border-transparent hover:border-slate-100 transition-all",
                            role === 'Coach' && "cursor-default hover:bg-transparent hover:border-transparent"
                          )}
                        >
                          {student.coaches?.name ? (
                            <span className="text-xs font-semibold text-slate-700">{student.coaches.name}</span>
                          ) : (
                            <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest">{role === 'Coach' ? 'No Coach' : '+ Coach'}</span>
                          )}
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        {viewMode === 'active' ? (
                          <span className="inline-flex items-center px-2 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-md text-[9px] font-bold uppercase tracking-widest">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-200 rounded-md text-[9px] font-bold uppercase tracking-widest">
                            Archived
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right relative">
                        <button 
                          onClick={() => setActiveMenu(activeMenu === student.id ? null : student.id)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all"
                        >
                          <MoreVertical size={16} />
                        </button>
 
                        {activeMenu === student.id && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                            <div className={cn(
                              "absolute right-8 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left",
                              isLastRows ? "bottom-0 mb-8 origin-bottom-right" : "top-2 mt-0 origin-top-right"
                            )}>
                              <button onClick={() => { navigate(`/students/${student.id}`); setActiveMenu(null); }}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <ExternalLink size={14} className="text-slate-400" /> Open Profile
                              </button>
                              {(role === 'Admin' || role === 'Owner') && (
                                <>
                                  {viewMode === 'active' ? (
                                    <>
                                      <button onClick={() => { setEditingStudent(student); setActiveMenu(null); }}
                                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                        <Edit2 size={14} className="text-slate-400" /> Edit
                                      </button>
                                      <button onClick={() => handleArchive(student)}
                                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-orange-600 hover:bg-orange-50 flex items-center gap-2">
                                        <Archive size={14} className="text-orange-400" /> Archive
                                      </button>
                                    </>
                                  ) : (
                                    <button onClick={() => handleRestore(student)}
                                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-green-600 hover:bg-green-50 flex items-center gap-2">
                                      <RefreshCw size={14} className="text-green-500" /> Restore
                                    </button>
                                  )}
                                  <div className="h-px bg-slate-100 my-1 mx-2" />
                                  <button onClick={() => handleDelete(student)}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2">
                                    <Trash2 size={14} /> Delete
                                  </button>
                                </>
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
    </div>
  );
};

export default StudentsPage;
