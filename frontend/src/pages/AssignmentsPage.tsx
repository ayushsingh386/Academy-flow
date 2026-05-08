 
import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Plus, CheckCircle2, Clock, X, Save,
  Loader2, Filter, Link2, FileText, Video,
  Puzzle, Swords, Star, Users, RefreshCw, MoreVertical, Trash2, MessageCircle, UserCircle, Edit2
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';

// ── Types ──────────────────────────────────────────────────────────────────
interface Batch { id: string; name: string; }
interface Coach { id: string; name: string; }
interface Student { id: string; name: string; }

interface Assignment {
  id: string;
  title: string;
  description?: string;
  assignment_type: 'puzzle' | 'opening' | 'endgame' | 'game_analysis' | 'video' | 'pgn';
  batch_id?: string;
  student_id?: string;
  coach_id?: string;
  due_date?: string;
  resource_url?: string;
  pgn_content?: string;
  is_published: boolean;
  created_at: string;
  batches?: { name: string } | null;
  coaches?: { name: string } | null;
  students?: { name: string } | null;
  assignment_completions?: { id: string; student_id: string; completed_at: string; students?: { name: string } }[];
}

const TYPE_META: Record<string, { label: string; icon: React.FC<{ size?: number; className?: string }>; color: string }> = {
  puzzle:       { label: 'Puzzle Set',     icon: Puzzle,    color: 'bg-violet-100 text-violet-700 border-violet-200' },
  opening:      { label: 'Opening Prep',   icon: BookOpen,  color: 'bg-blue-100 text-blue-700 border-blue-200' },
  endgame:      { label: 'Endgame Study',  icon: Star,      color: 'bg-amber-100 text-amber-700 border-amber-200' },
  game_analysis:{ label: 'Game Analysis',  icon: Swords,    color: 'bg-rose-100 text-rose-700 border-rose-200' },
  video:        { label: 'Video Lesson',   icon: Video,     color: 'bg-sky-100 text-sky-700 border-sky-200' },
  pgn:          { label: 'PGN Upload',     icon: FileText,  color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
};

// ── Create/Edit Assignment Modal ───────────────────────────────────────────
interface AssignmentFormProps {
  onClose: () => void;
  onSuccess: () => void;
  batches: Batch[];
  coaches: Coach[];
  students: Student[];
  editing?: Assignment | null;
}

const AssignmentForm: React.FC<AssignmentFormProps> = ({ onClose, onSuccess, batches, coaches, students, editing }) => {
  const [form, setForm] = useState({
    title: editing?.title || '',
    description: editing?.description || '',
    assignment_type: editing?.assignment_type || 'puzzle',
    batch_id: editing?.batch_id || '',
    student_id: editing?.student_id || '',
    coach_id: editing?.coach_id || '',
    due_date: editing?.due_date || '',
    resource_url: editing?.resource_url || '',
    pgn_content: editing?.pgn_content || '',
    scope: editing?.student_id ? 'individual' : 'batch',
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!form.title.trim()) { toast('Title is required', 'error'); return; }
    setSaving(true); 
    try {
      const payload: Record<string, any> = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        assignment_type: form.assignment_type,
        batch_id: form.scope === 'batch' && form.batch_id ? form.batch_id : undefined,
        student_id: form.scope === 'individual' && form.student_id ? form.student_id : undefined,
        coach_id: form.coach_id || undefined,
        due_date: form.due_date || undefined,
        resource_url: form.resource_url.trim() || undefined,
        pgn_content: form.pgn_content.trim() || undefined,
      };
      if (editing) {
        await fetchWithAuth(`/assignments/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await fetchWithAuth('/assignments', { method: 'POST', body: JSON.stringify(payload) });
      }
      onSuccess();
      onClose();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Failed to save assignment', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
        <div className="px-8 py-5 bg-slate-900 rounded-t-3xl flex justify-between items-center shrink-0">
          <div>
            <h3 className="text-lg font-bold text-white">{editing ? 'Edit Homework' : 'Add Homework'}</h3>
            <p className="text-xs text-slate-400 font-medium">Create homework or practice task</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full transition-all"><X size={20} /></button>
        </div>

        <div className="p-8 space-y-5 overflow-y-auto flex-1 custom-scrollbar" data-lenis-prevent>

          {/* Title */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Title *</label>
            <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Tactical Puzzles Set #12"
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all" />
          </div>

          {/* Type */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Type</label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(TYPE_META).map(([key, meta]) => (
                <button key={key} onClick={() => setForm(p => ({ ...p, assignment_type: key as Assignment['assignment_type'] }))}
                  className={cn('flex flex-col items-center gap-1 p-3 rounded-2xl border text-xs font-bold transition-all', form.assignment_type === key ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300')}>
                  <meta.icon size={16} />
                  {meta.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scope — Batch or Individual */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Assign To</label>
              <select value={form.scope} onChange={e => setForm(p => ({ ...p, scope: e.target.value }))}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none">
                <option value="batch">Full Batch</option>
                <option value="individual">Individual Student</option>
              </select>
            </div>
            <div>
              {form.scope === 'batch' ? (
                <>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Batch</label>
                  <select value={form.batch_id} onChange={e => setForm(p => ({ ...p, batch_id: e.target.value }))}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none">
                    <option value="">All batches</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </>
              ) : (
                <>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Student</label>
                  <select value={form.student_id} onChange={e => setForm(p => ({ ...p, student_id: e.target.value }))}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none">
                    <option value="">Select student</option>
                    {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </>
              )}
            </div>
          </div>

          {/* Coach + Due Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Assigned Coach</label>
              <select value={form.coach_id} onChange={e => setForm(p => ({ ...p, coach_id: e.target.value }))}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none">
                <option value="">Any coach</option>
                {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Due Date</label>
              <input type="date" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all" />
            </div>
          </div>

          {/* Resource URL */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Batch Link / Material <span className="normal-case font-normal text-slate-400">(Lichess study, YouTube, etc.)</span></label>
            <div className="relative">
              <Link2 size={15} className="absolute left-4 top-3.5 text-slate-400" />
              <input type="url" value={form.resource_url} onChange={e => setForm(p => ({ ...p, resource_url: e.target.value }))}
                placeholder="https://..."
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all" />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Coach's Notes</label>
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="What should students focus on?"
              rows={3}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none" />
          </div>

          {/* PGN content if type is pgn */}
          {form.assignment_type === 'pgn' && (
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Chess Moves (PGN)</label>
              <textarea value={form.pgn_content} onChange={e => setForm(p => ({ ...p, pgn_content: e.target.value }))}
                placeholder="Paste PGN here..."
                rows={4}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none" />
            </div>
          )}
        </div>

        <div className="px-8 py-5 flex gap-3 border-t border-slate-100 shrink-0">
          <button onClick={onClose} className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-all">Cancel</button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-blue-700 disabled:opacity-50 transition-all">
            {saving ? <><Loader2 size={14} className="animate-spin" />Saving...</> : <><Save size={14} />Save Homework</>}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────
const AssignmentsPage: React.FC = () => {
  const { academy } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [filterType, setFilterType] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!academy) return;
    setLoading(true); 
    try {
      const params = new URLSearchParams();
      if (filterType) params.set('type', filterType);
      if (filterBatch) params.set('batch_id', filterBatch);

      const [asgn, batchData, coachData, studentData] = await Promise.all([
        fetchWithAuth(`/assignments${params.toString() ? '?' + params : ''}`),
        fetchWithAuth('/batches'),
        fetchWithAuth('/coaches'),
        fetchWithAuth('/students'),
      ]);
      setAssignments(asgn || []);
      setBatches(batchData || []);
      setCoaches(coachData || []);
      setStudents(studentData || []);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Failed to load', 'error');
    } finally {
      setLoading(false);
    }
  }, [academy, filterType, filterBatch]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this assignment? This cannot be undone.')) return;
    try {
      await fetchWithAuth(`/assignments/${id}`, { method: 'DELETE' });
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Delete failed');
    }
  };

  const toggleComplete = async (assignmentId: string, studentId: string, currentlyDone: boolean) => {
    setCompleting(`${assignmentId}_${studentId}`);
    try {
      if (currentlyDone) {
        await fetchWithAuth(`/assignments/${assignmentId}/complete/${studentId}`, { method: 'DELETE' });
      } else {
        await fetchWithAuth(`/assignments/${assignmentId}/complete/${studentId}`, { method: 'POST', body: JSON.stringify({}) });
      }
      load();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to update');
    } finally {
      setCompleting(null);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700">
      {(showForm || editing) && (
        <AssignmentForm
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={load}
          batches={batches}
          coaches={coaches}
          students={students}
          editing={editing}
        />
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <BookOpen className="text-blue-600" size={24} />
            Homework
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">Homework and practice for students</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group relative overflow-hidden">
          <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
          Add Homework
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Filter size={14} className="text-slate-400" />
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none">
          <option value="">All Types</option>
          {Object.entries(TYPE_META).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
        </select>
        <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
          className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 appearance-none">
          <option value="">All Batches</option>
          {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button onClick={load} className="p-2 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded-xl transition-all">
          <RefreshCw size={14} />
        </button>
        <span className="ml-auto text-xs font-bold text-slate-400 uppercase tracking-widest">{assignments.length} homework items</span>
      </div>

      

      {loading ? (
        <div className="flex items-center justify-center py-32">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-slate-900" />
        </div>
      ) : assignments.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col items-center justify-center py-24 gap-4">
          <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center">
            <BookOpen size={28} className="text-slate-300" />
          </div>
          <div className="text-center">
            <p className="font-bold text-slate-900">No homework yet</p>
            <p className="text-slate-400 text-sm mt-1">Create your first homework or practice task</p>
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all">
            <Plus size={14} /> Add Homework
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/40 overflow-hidden relative">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Homework Title</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Assigned To</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Deadline</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {assignments.map((a) => {
                const meta = TYPE_META[a.assignment_type] || TYPE_META.puzzle;
                const completions = a.assignment_completions || [];
                const dueDate = a.due_date ? new Date(a.due_date) : null;
                const isOverdue = dueDate && dueDate < new Date();
                
                return (
                  <tr key={a.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-4">
                        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center border shrink-0', meta.color)}>
                          <meta.icon size={18} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900 tracking-tight">{a.title}</span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{meta.label}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-1">
                        {a.batches?.name && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                            <Users size={12} className="text-blue-500" />
                            {a.batches.name}
                          </div>
                        )}
                        {a.students?.name && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                            <UserCircle size={12} className="text-indigo-500" />
                            {a.students.name}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      {dueDate ? (
                        <div className={cn('flex items-center gap-2 text-xs font-bold', isOverdue ? 'text-rose-500' : 'text-slate-500')}>
                          <Clock size={12} />
                          {dueDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-slate-300 italic">No deadline</span>
                      )}
                    </td>
                    <td className="px-10 py-6">
                      <button 
                        onClick={() => { if (a.batches) setExpandedId(expandedId === `status_${a.id}` ? null : `status_${a.id}`); }}
                        className={cn('px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border transition-all', 
                          completions.length > 0 ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100')}
                      >
                        {completions.length > 0 ? `${completions.length} Finished` : 'Not Done'}
                      </button>
                    </td>
                    <td className="px-10 py-6 text-right relative">
                      <button 
                        onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                        className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all"
                      >
                        <MoreVertical size={20} />
                      </button>

                      {expandedId === a.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setExpandedId(null)} />
                          <div className="absolute right-10 top-16 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                            <button onClick={() => { setExpandedId(`status_${a.id}`); }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors">
                              <CheckCircle2 size={16} />
                              Who has done it?
                            </button>
                            {a.resource_url && (
                              <a href={a.resource_url} target="_blank" rel="noopener noreferrer"
                                className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                <Link2 size={16} />
                                Open Link
                              </a>
                            )}
                            <button onClick={() => {
                              const portalLink = window.location.origin + '/parent';
                              const msg = `♟️ *New Homework: ${a.title}*\n\nType: ${a.assignment_type.replace('_', ' ')}\nDue: ${a.due_date || 'N/A'}\n\nView details & resources in your Parent Portal:\n${portalLink}`;
                              window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
                              setExpandedId(null);
                            }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors">
                              <MessageCircle size={16} />
                              WhatsApp Share
                            </button>
                            <button onClick={() => { setEditing(a); setExpandedId(null); }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                              <Edit2 size={16} />
                              Edit Homework
                            </button>
                            <button onClick={() => { handleDelete(a.id); setExpandedId(null); }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors">
                              <Trash2 size={16} />
                              Delete Homework
                            </button>
                          </div>
                        </>
                      )}

                      {/* Student Status Modal */}
                      {expandedId === `status_${a.id}` && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setExpandedId(null)}>
                          <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                            <div className="px-8 py-5 bg-slate-900 flex justify-between items-center">
                              <div>
                                <h3 className="text-white font-bold">Who Finished?</h3>
                                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">{a.title}</p>
                              </div>
                              <button onClick={() => setExpandedId(null)} className="text-slate-400 hover:text-white"><X size={20} /></button>
                            </div>
                            <div className="p-8 max-h-[60vh] overflow-y-auto space-y-3">
                              {students
                                .filter(s => !a.student_id || s.id === a.student_id)
                                .filter(s => !a.batch_id || (s as { batch_id?: string }).batch_id === a.batch_id || true) // Simplified filtering
                                .map(s => {
                                  const done = completions.some(c => c.student_id === s.id);
                                  const key = `${a.id}_${s.id}`;
                                  return (
                                    <div key={s.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                      <span className="text-sm font-bold text-slate-700">{s.name}</span>
                                      <button
                                        onClick={() => toggleComplete(a.id, s.id, done)}
                                        disabled={completing === key}
                                        className={cn('px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all', 
                                          done ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-200 text-slate-500 hover:bg-slate-300')}
                                      >
                                        {completing === key ? <Loader2 size={12} className="animate-spin" /> : done ? 'Finished' : 'Mark Finished'}
                                      </button>
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};

export default AssignmentsPage;
