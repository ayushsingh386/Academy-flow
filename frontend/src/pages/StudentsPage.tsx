import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Search, Users, Plus, Edit2, 
  Trash2, X,
  MoreVertical, ExternalLink, Upload, UserPlus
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
    batch_id: '', coach_id: ''
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (student) {
      setForm({
        name: student.name || '',
        age: String(student.age || ''),
        rating: String(student.rating || ''),
        level: student.level || 'Beginner',
        parent_name: student.parent_name || '',
        phone: student.phone || '',
        email: student.email || '',
        lichess_username: student.lichess_username || '',
        fide_id: student.fide_id || '',
        batch_id: student.batch_id || '',
        coach_id: student.coach_id || '',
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
          age: form.age ? parseInt(form.age) : undefined,
          rating: form.rating ? parseInt(form.rating) : undefined,
          batch_id: form.batch_id || null,
          coach_id: form.coach_id || null,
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
        <div className="flex-1 overflow-y-auto p-10 space-y-8 bg-white">
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 ml-1">Student Name</label>
              <input type="text" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all" />
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 ml-1">Age</label>
                <input type="number" value={form.age} onChange={e => setForm(prev => ({ ...prev, age: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 ml-1">Level</label>
                <select value={form.level} onChange={e => setForm(prev => ({ ...prev, level: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none">
                  {['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'].map(l => <option key={l}>{l}</option>)}
                </select>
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
      {editingStudent && <EditStudentModal student={editingStudent} onClose={() => setEditingStudent(null)} onSuccess={loadStudents} />}
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Users className="text-blue-600" size={24} />
            Student Directory
          </h1>
          {!loading && (
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1 ml-9">
              {students.length} Enrolled Students
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 relative">
          <button onClick={() => setIsImportModalOpen(true)} className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 group">
            <Upload size={14} className="mr-2" /> 
            Bulk Upload
          </button>
          <button onClick={() => setIsAddModalOpen(true)} className="flex items-center px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group">
            <Plus size={14} className="mr-2 group-hover:rotate-90 transition-transform" /> 
            Enroll Student
          </button>
        </div>
      </div>

      {/* Control Bar: Search & View Filters */}
      <div className="bg-white px-8 py-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-gray-50 p-1.5 rounded-2xl w-fit border border-gray-100">
           {(['All Students', 'Active', 'Inactive'] as const).map(f => (
              <button 
                key={f}
                className={`px-5 py-2.5 text-[10px] font-bold rounded-xl transition-all tracking-widest uppercase ${f === 'All Students' ? 'bg-white text-blue-600 shadow-md border border-gray-100' : 'text-gray-400'}`}
              >
                {f}
              </button>
           ))}
        </div>

        <div className="flex-1 max-w-md relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search by name, parent, or level..." 
            className="w-full pl-12 pr-6 py-3.5 bg-gray-50/50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all font-bold text-sm outline-none placeholder:font-medium placeholder:text-gray-300"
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
            <div key={student.id} className="bg-white p-5 rounded-[1.5rem] border border-slate-100 hover:border-blue-200 transition-all shadow-sm hover:shadow-md flex items-center justify-between group">
              <div className="flex items-center gap-5 cursor-pointer" onClick={() => navigate(`/students/${student.id}`)}>
                <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center font-bold text-slate-400 text-lg uppercase">
                  {student.name.charAt(0)}
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{student.name}</h3>
                  <div className="flex items-center gap-3">
                    <span className={cn("px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-widest border shadow-sm", getLevelBadge(student.level))}>{student.level}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-200" />
                    {student.batches?.name ? (
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.batches.name}</span>
                    ) : (
                      <button onClick={(e) => { e.stopPropagation(); setEditingStudent(student); }} className="flex items-center gap-1.5 px-2 py-0.5 bg-amber-50 text-amber-600 rounded-lg text-[9px] font-bold uppercase tracking-widest border border-amber-100 hover:bg-amber-100 transition-colors">
                         No Batch Assigned
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <div className="hidden md:flex flex-col items-end min-w-[120px]">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Coach</p>
                  {student.coaches?.name ? (
                    <p className="text-xs font-bold text-slate-700">{student.coaches.name}</p>
                  ) : (
                    <button onClick={(e) => { e.stopPropagation(); setEditingStudent(student); }} className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-50 text-blue-600 rounded-lg text-[9px] font-bold uppercase tracking-widest border border-blue-100 hover:bg-blue-100 transition-colors">
                      <UserPlus size={10} /> Assign Coach
                    </button>
                  )}
                </div>
                <div className="w-px h-8 bg-slate-100 hidden md:block" />
                <div className="relative">
                  <button 
                    onClick={() => setActiveMenu(activeMenu === student.id ? null : student.id)}
                    className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                  >
                    <MoreVertical size={20} />
                  </button>

                  {activeMenu === student.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                      <div className="absolute right-0 top-12 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200">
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
