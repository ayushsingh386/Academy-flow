import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { 
  Search, Users, Plus, Edit2, 
  Trash2, X,
  MoreVertical, ExternalLink, Upload, 
  RefreshCw, Archive, ChevronLeft, Inbox
} from 'lucide-react';
import { cn } from '../lib/utils';
import { fetchWithAuth, getCachedData } from '../lib/api';
import { useNavigate, useLocation } from 'react-router-dom';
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
          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"><X size={24} /></motion.button>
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
          </div>
        </div>
        <div className="px-10 py-8 bg-slate-50 flex gap-4 shrink-0">
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 rounded-2xl font-bold text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all cursor-pointer">Cancel</motion.button>
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleSave} disabled={saving} className="flex-1 py-4 bg-purple-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-xl shadow-purple-600/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer">
            {saving ? 'Saving...' : 'Save Changes'}
          </motion.button>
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
          <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"><X size={20} /></motion.button>
        </div>
        
        <div className="p-8 space-y-6">
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white font-bold text-lg">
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
              <select 
                value={selectedId} 
                onChange={e => setSelectedId(e.target.value)}
                className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:ring-4 focus:ring-purple-50 transition-all appearance-none cursor-pointer"
              >
                <option value="">No {type === 'coach' ? 'Coach' : 'Batch'} Assigned</option>
                {items.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="p-8 pt-0 flex gap-3">
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={onClose} className="flex-1 py-3.5 px-4 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all cursor-pointer">Cancel</motion.button>
          <motion.button 
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={handleAssign}
            disabled={saving}
            className="flex-[1.5] py-3.5 px-4 bg-purple-600 text-white rounded-2xl font-bold text-sm hover:bg-purple-700 shadow-lg shadow-purple-200 disabled:opacity-50 transition-all cursor-pointer"
          >
            {saving ? 'Updating...' : `Assign ${type === 'coach' ? 'Coach' : 'Batch'}`}
          </motion.button>
        </div>
      </div>
    </div>
  );
};

// ── Main StudentsPage
const StudentsPage: React.FC = () => {
  const { academy, role } = useAuth();
  const location = useLocation();

  const cachedActive = getCachedData<Student[]>('/students');
  const cachedArchived = getCachedData<Student[]>('/students/archived');
  
  const initialStudents = Array.isArray(cachedActive) ? [
    ...cachedActive.map((s: any) => ({ ...s, is_archived: false })),
    ...(Array.isArray(cachedArchived) ? cachedArchived : []).map((s: any) => ({ ...s, is_archived: true }))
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

  const isCoachRole = role === 'Coach' || location.pathname.startsWith('/coach');

  const loadStudents = useCallback(async () => {
    try {
      if (!getCachedData('/students')) {
        setLoading(true); 
      }
      const [activeData, archivedData] = await Promise.all([
        fetchWithAuth('/students').catch(() => []),
        fetchWithAuth('/students/archived').catch(() => [])
      ]);
      const activeList = Array.isArray(activeData) ? activeData : [];
      const archivedList = Array.isArray(archivedData) ? archivedData : [];
      const combined = [
        ...activeList.map((s: any) => ({ ...s, is_archived: false })),
        ...archivedList.map((s: any) => ({ ...s, is_archived: true }))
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
      (s.email && s.email.toLowerCase().includes(lower)) ||
      (s.phone && s.phone.includes(lower)) ||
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
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12 font-sans max-w-6xl mx-auto">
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

      {/* Coach Role Specific Back Button & Header matching Screenshot 1 */}
      {isCoachRole ? (
        <div className="space-y-6">
          <motion.button
            whileHover={{ x: -3 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
          >
            <ChevronLeft size={16} /> Back
          </motion.button>

          <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
            <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">Students</h1>
            <p className="text-xs font-semibold text-slate-500 mt-2">
              Students on your roster — from your sessions and admin assignments
            </p>
          </div>
        </div>
      ) : (
        <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-lg shadow-md">
                <Users size={20} strokeWidth={2.5} />
              </div>
              Student Directory
            </h1>
            {!loading && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-purple-100 bg-purple-50 text-purple-600">
                {students.filter(s => !s.is_archived).length} Enrolled
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(role === 'Admin' || role === 'Owner') && (
              <>
                <motion.button 
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 text-xs bg-indigo-50 text-indigo-600 rounded-lg font-bold hover:bg-indigo-100 transition-all border border-indigo-100 shadow-sm cursor-pointer"
                >
                  <Upload size={14} /> Import CSV
                </motion.button>
                <motion.button 
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setIsAddModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 text-xs bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 transition-all shadow-md cursor-pointer"
                >
                  <Plus size={14} /> Add Student
                </motion.button>
              </>
            )}
            <motion.button 
              whileHover={{ rotate: 90 }} whileTap={{ scale: 0.9 }}
              onClick={loadStudents}
              className="p-2 bg-white text-slate-400 hover:text-purple-600 rounded-lg border border-slate-200 shadow-sm transition-all cursor-pointer"
              aria-label="Refresh students"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </motion.button>
          </div>
        </header>
      )}

      <AddStudentModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSuccess={() => { loadStudents(); setIsAddModalOpen(false); }} />
      {isImportModalOpen && <ImportStudentsModal isOpen onClose={() => setIsImportModalOpen(false)} onSuccess={() => { loadStudents(); setIsImportModalOpen(false); }} />}

      {/* Main Container for Search & List matching Screenshot 1 */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Search Bar Container matching Screenshot 1 */}
        <div className="relative group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-purple-500" size={20} />
          <input 
            type="text" 
            placeholder={isCoachRole ? "Search students by name, username, email, phone, or ID..." : "Search student..."} 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-14 pr-5 py-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl text-sm font-semibold outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
          />
          {isCoachRole && (
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500 ml-1">
              <Users size={14} className="text-purple-600" />
              <span>Showing <span className="font-extrabold text-slate-900">{filteredStudents.length}</span> of <span className="font-extrabold text-slate-900">{students.length}</span> students</span>
            </div>
          )}
        </div>

        {!isCoachRole && (
          <div className="flex gap-1 p-1 bg-slate-100 rounded-xl w-fit">
             {(['active', 'archived'] as const).map(mode => (
                <motion.button 
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
                    viewMode === mode 
                      ? "bg-white text-purple-600 shadow-sm" 
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  {mode}
                </motion.button>
             ))}
          </div>
        )}

        {/* List Grid / Empty State matching Screenshot 1 */}
        <div className="overflow-x-auto min-h-[250px]" data-lenis-prevent>
          {loading ? (
            <div className="space-y-4 py-8">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-slate-50 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : filteredStudents.length === 0 ? (
            /* Empty State Container matching Screenshot 1 */
            <div className="py-16 text-center flex flex-col items-center justify-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-300 shadow-inner">
                <Inbox size={32} />
              </div>
              <p className="text-base font-extrabold text-slate-700">No students found.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 text-[10px] font-extrabold uppercase tracking-widest">
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Coach</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredStudents.map((student) => (
                  <motion.tr 
                    whileHover={{ scale: 1.005, backgroundColor: 'rgba(248, 250, 252, 1)' }}
                    key={student.id} 
                    className="transition-colors group"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate(`/students/${student.id}`)}>
                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-extrabold text-sm shrink-0 shadow-xs">
                          {student.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span className="text-sm font-extrabold text-slate-900 group-hover:text-purple-600 transition-colors">{student.name}</span>
                          <span className="text-[11px] text-slate-400 block font-medium">Age: {student.age || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={cn("inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border", getLevelBadge(student.level))}>
                        {student.level}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <motion.button 
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => role !== 'Coach' && setAssigningMode({ student, type: 'batch' })}
                        className={cn(
                          "group flex items-center gap-1 px-2.5 py-1 rounded-lg border border-transparent transition-all",
                          role === 'Coach' ? "cursor-default" : "hover:bg-purple-50 cursor-pointer"
                        )}
                      >
                        {student.batches?.name ? (
                          <span className="text-xs font-bold text-slate-700">{student.batches.name}</span>
                        ) : (
                          <span className="text-[10px] font-extrabold text-rose-500 uppercase tracking-widest">{role === 'Coach' ? 'No Batch' : '+ Batch'}</span>
                        )}
                      </motion.button>
                    </td>
                    <td className="px-4 py-4">
                      <motion.button 
                        whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                        onClick={() => role !== 'Coach' && setAssigningMode({ student, type: 'coach' })}
                        className={cn(
                          "group flex items-center gap-1 px-2.5 py-1 rounded-lg border border-transparent transition-all",
                          role === 'Coach' ? "cursor-default" : "hover:bg-purple-50 cursor-pointer"
                        )}
                      >
                        {student.coaches?.name ? (
                          <span className="text-xs font-bold text-slate-700">{student.coaches.name}</span>
                        ) : (
                          <span className="text-[10px] font-extrabold text-amber-600 uppercase tracking-widest">{role === 'Coach' ? 'No Coach' : '+ Coach'}</span>
                        )}
                      </motion.button>
                    </td>
                    <td className="px-4 py-4">
                      {viewMode === 'active' ? (
                        <span className="inline-flex items-center px-2.5 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-lg text-[10px] font-extrabold uppercase tracking-widest">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 bg-slate-50 text-slate-500 border border-slate-200 rounded-lg text-[10px] font-extrabold uppercase tracking-widest">
                          Archived
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right relative">
                      <motion.button 
                        whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                        onClick={() => setActiveMenu(activeMenu === student.id ? null : student.id)}
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-xl transition-all cursor-pointer"
                      >
                        <MoreVertical size={16} />
                      </motion.button>

                      {activeMenu === student.id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                          <div className="absolute right-8 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-2 text-left space-y-1">
                            <motion.button whileHover={{ x: 3 }} onClick={() => { navigate(`/students/${student.id}`); setActiveMenu(null); }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-purple-50 hover:text-purple-600 flex items-center gap-2 cursor-pointer">
                              <ExternalLink size={14} /> Open Profile
                            </motion.button>
                            {(role === 'Admin' || role === 'Owner') && (
                              <>
                                {viewMode === 'active' ? (
                                  <>
                                    <motion.button whileHover={{ x: 3 }} onClick={() => { setEditingStudent(student); setActiveMenu(null); }}
                                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-slate-700 hover:bg-purple-50 hover:text-purple-600 flex items-center gap-2 cursor-pointer">
                                      <Edit2 size={14} /> Edit
                                    </motion.button>
                                    <motion.button whileHover={{ x: 3 }} onClick={() => handleArchive(student)}
                                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-orange-600 hover:bg-orange-50 flex items-center gap-2 cursor-pointer">
                                      <Archive size={14} /> Archive
                                    </motion.button>
                                  </>
                                ) : (
                                  <motion.button whileHover={{ x: 3 }} onClick={() => handleRestore(student)}
                                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-green-600 hover:bg-green-50 flex items-center gap-2 cursor-pointer">
                                    <RefreshCw size={14} /> Restore
                                  </motion.button>
                                )}
                                <div className="h-px bg-slate-100 my-1 mx-2" />
                                <motion.button whileHover={{ x: 3 }} onClick={() => handleDelete(student)}
                                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-extrabold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer">
                                  <Trash2 size={14} /> Delete
                                </motion.button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentsPage;
