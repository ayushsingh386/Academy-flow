import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Search, Users, Plus, Edit2, 
  Trash2, X,
  MoreVertical, ExternalLink, Upload, 
  RefreshCcw as RefreshIcon
} from 'lucide-react';
import { cn } from '../lib/utils';
import { fetchWithAuth } from '../lib/api';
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
  createdAt: string;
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
    batch_id: '', coach_id: '', scholarship_amount: '0', discount_type: 'NONE'
  });
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);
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
        scholarship_amount: String(student.scholarship_amount || '0'),
        discount_type: student.discount_type || 'NONE',
      });

      // Fetch batches and coaches
      fetchWithAuth('/batches').then(data => setBatches(data || [])).catch(console.error);
      fetchWithAuth('/coaches').then(data => setCoaches(data || [])).catch(console.error);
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
  const { academy } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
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
      setLoading(true); 
      const data = await fetchWithAuth('/students');
      setStudents(data || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { if (academy) loadStudents(); }, [academy, loadStudents]);

  const handleDelete = async (student: Student) => {
    if (!window.confirm(`Delete ${student.name}'s record?`)) return;
    try {
      await fetchWithAuth(`/students/${student.id}`, { method: 'DELETE' });
      loadStudents(); setActiveMenu(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const filteredStudents = useMemo(() => {
    if (!searchTerm) return students;
    const lower = searchTerm.toLowerCase();
    return students.filter(s =>
      s.name.toLowerCase().includes(lower) ||
      (s.batches?.name && s.batches.name.toLowerCase().includes(lower))
    );
  }, [students, searchTerm]);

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
      
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 md:p-8 rounded-ag border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
             <Users className="text-blue-600" size={24} />
             Student Directory
          </h1>
          {!loading && (
            <p className="text-[10px] md:text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1 ml-9">
              {students.length} Enrolled Student{students.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 md:gap-3 relative">
          <button onClick={() => setIsImportModalOpen(true)} className="flex-1 sm:flex-none flex items-center justify-center px-4 md:px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-[10px] md:text-[11px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 group">
            <Upload size={14} className="mr-2" /> 
            Import
          </button>
          <button onClick={() => setIsAddModalOpen(true)} className="flex-1 sm:flex-none flex items-center justify-center px-4 md:px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[10px] md:text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group">
            <Plus size={14} className="mr-2 group-hover:rotate-90 transition-transform" /> 
            Add New
          </button>
          <button 
            onClick={loadStudents}
            className="p-2.5 bg-slate-50 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all shadow-inner group border border-slate-100"
            aria-label="Refresh students"
          >
            <RefreshIcon size={14} className="group-hover:rotate-180 transition-transform" />
          </button>
        </div>
      </div>

      {/* Control Bar: Search & View Filters */}
      <div className="bg-white px-4 md:px-8 py-4 md:py-5 rounded-ag border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-gray-50 p-1 rounded-2xl w-full md:w-fit border border-gray-100 overflow-x-auto scrollbar-hide">
           {(['All Students', 'Active', 'Inactive'] as const).map(f => (
              <button 
                key={f}
                className={`flex-1 md:flex-none px-4 md:px-5 py-2 md:py-2.5 text-[10px] font-bold rounded-xl transition-all tracking-widest uppercase whitespace-nowrap ${f === 'All Students' ? 'bg-white text-blue-600 shadow-md border border-gray-100' : 'text-gray-400'}`}
              >
                {f}
              </button>
           ))}
        </div>

        <div className="flex-1 max-w-full md:max-w-md relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search by name, parent, or level..." 
            className="w-full pl-12 pr-6 py-3 md:py-3.5 bg-gray-50/50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all font-bold text-sm outline-none placeholder:font-medium placeholder:text-gray-300"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <AddStudentModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSuccess={() => { loadStudents(); setIsAddModalOpen(false); }} />
      {isImportModalOpen && <ImportStudentsModal isOpen onClose={() => setIsImportModalOpen(false)} onSuccess={() => { loadStudents(); setIsImportModalOpen(false); }} />}

      <div className="space-y-3">
        {loading ? (
          [...Array(6)].map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-[1.5rem] border border-slate-100 animate-pulse" />
          ))
        ) : filteredStudents.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center bg-white rounded-[2.5rem] border border-slate-100 shadow-sm animate-in fade-in duration-500">
            <img 
              src="/illustrations/empty-students.png" 
              alt="No Students" 
              className="w-64 h-64 object-contain opacity-80"
            />
            <div className="text-center -mt-4">
              <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">No Students Found</p>
              <p className="text-[11px] font-medium text-slate-400 mt-1 max-w-[240px]">
                Start by adding your first student to manage their records.
              </p>
            </div>
          </div>
        ) : (
          filteredStudents.map((student) => (
            <div key={student.id} className="bg-white p-4 sm:p-5 rounded-[1.5rem] border border-slate-100 hover:border-blue-200 transition-all shadow-sm hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 group">
              <div className="flex items-center gap-4 sm:gap-5 cursor-pointer flex-1 min-w-0" onClick={() => navigate(`/students/${student.id}`)}>
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center font-bold text-slate-400 text-lg uppercase shrink-0">
                  {student.name.charAt(0)}
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate">{student.name}</h3>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <span className={cn("px-2 py-0.5 rounded-lg text-[8px] sm:text-[9px] font-bold uppercase tracking-widest border shadow-sm shrink-0", getLevelBadge(student.level))}>{student.level}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-200 hidden sm:block" />
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setAssigningMode({ student, type: 'batch' }); }}
                        className="group flex items-center gap-1 px-2 py-1 hover:bg-slate-50 rounded-lg transition-all border border-slate-100/50 sm:border-transparent sm:hover:border-slate-100"
                      >
                        {student.batches?.name ? (
                          <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest group-hover:text-blue-600 truncate max-w-[80px] sm:max-w-none">{student.batches.name}</span>
                        ) : (
                          <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-rose-400 uppercase tracking-widest">
                            <Plus size={8} /> Batch
                          </span>
                        )}
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setAssigningMode({ student, type: 'coach' }); }}
                        className="group flex items-center gap-1 px-2 py-1 hover:bg-slate-50 rounded-lg transition-all border border-slate-100/50 sm:border-transparent sm:hover:border-slate-100"
                      >
                        {student.coaches?.name ? (
                          <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest group-hover:text-blue-600 truncate max-w-[80px] sm:max-w-none">{student.coaches.name}</span>
                        ) : (
                          <span className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-amber-500 uppercase tracking-widest">
                            <Plus size={8} /> Coach
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-50">
                <div className="flex flex-col items-start sm:items-end min-w-[80px] sm:min-w-[120px]">
                  <p className="text-[8px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5 sm:mb-1">Status</p>
                  <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-green-50 text-green-600 rounded-lg text-[8px] sm:text-[10px] font-bold uppercase tracking-widest border border-green-100 shadow-sm">
                    Active
                  </span>
                </div>
                <div className="w-px h-8 bg-slate-100 hidden sm:block" />
                <div className="relative">
                  <button 
                    onClick={() => setActiveMenu(activeMenu === student.id ? null : student.id)}
                    className="p-2 sm:p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                  >
                    <MoreVertical size={18} />
                  </button>

                  {activeMenu === student.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                      <div className="absolute right-0 bottom-full sm:bottom-auto sm:top-12 mb-2 sm:mb-0 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200">
                        <button onClick={() => { navigate(`/students/${student.id}`); setActiveMenu(null); }}
                          className="w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                          <ExternalLink size={14} /> Open Profile
                        </button>
                        <button onClick={() => { setEditingStudent(student); setActiveMenu(null); }}
                          className="w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors">
                          <Edit2 size={14} /> Edit
                        </button>
                        <div className="my-1 border-t border-slate-50" />
                        <button onClick={() => handleDelete(student)}
                          className="w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors">
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default StudentsPage;
