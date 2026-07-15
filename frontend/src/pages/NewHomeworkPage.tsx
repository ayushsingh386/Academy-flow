import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';
import { ChevronLeft, Save, Loader2, Puzzle, BookOpen, Star, Swords, Video, FileText } from 'lucide-react';

interface Batch {
  id: string;
  name: string;
}

interface Coach {
  id: string;
  name: string;
}

interface Student {
  id: string;
  name: string;
}

const TYPE_META: Record<string, { label: string; icon: React.FC<{ size?: number; className?: string }> }> = {
  puzzle:       { label: 'Puzzle Set',     icon: Puzzle },
  opening:      { label: 'Opening Prep',   icon: BookOpen },
  endgame:      { label: 'Endgame Study',  icon: Star },
  game_analysis:{ label: 'Game Analysis',  icon: Swords },
  video:        { label: 'Video Lesson',   icon: Video },
  pgn:          { label: 'PGN Upload',     icon: FileText },
};

const NewHomeworkPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { toast } = useToast();

  const [form, setForm] = useState({
    title: '',
    description: '',
    assignment_type: 'puzzle',
    batch_id: '',
    student_id: '',
    coach_id: '',
    due_date: '',
    resource_url: '',
    pgn_content: '',
    scope: 'batch',
  });

  const [batches, setBatches] = useState<Batch[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadDependencies = async () => {
      setLoading(true);
      try {
        const [batchData, coachData, studentData] = await Promise.all([
          fetchWithAuth('/batches').catch(() => []),
          fetchWithAuth('/coaches').catch(() => []),
          fetchWithAuth('/students').catch(() => []),
        ]);
        setBatches(batchData || []);
        setCoaches(coachData || []);
        setStudents(studentData || []);

        if (id) {
          const res = await fetchWithAuth(`/assignments/${id}`);
          if (res) {
            setForm({
              title: res.title || '',
              description: res.description || '',
              assignment_type: res.assignment_type || 'puzzle',
              batch_id: res.batch_id || '',
              student_id: res.student_id || '',
              coach_id: res.coach_id || '',
              due_date: res.due_date ? res.due_date.slice(0, 10) : '',
              resource_url: res.resource_url || '',
              pgn_content: res.pgn_content || '',
              scope: res.student_id ? 'individual' : 'batch',
            });
          }
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load details', 'error');
        navigate('/assignments');
      } finally {
        setLoading(false);
      }
    };

    loadDependencies();
  }, [id, navigate, toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast('Title is required', 'error');
      return;
    }

    setSubmitting(true);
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

      if (isEdit) {
        await fetchWithAuth(`/assignments/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Homework updated successfully', 'success');
      } else {
        await fetchWithAuth('/assignments', { method: 'POST', body: JSON.stringify(payload) });
        toast('Homework added successfully', 'success');
      }
      navigate('/assignments');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save homework', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400";
  const selectCls = `${inputCls} cursor-pointer`;
  const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Back button */}
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-purple-600 p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{isEdit ? 'Edit Homework' : 'Add Homework'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">{isEdit ? 'Update details of the assignment task.' : 'Create a new homework or practice task for a batch or student.'}</p>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-12 text-center">
          <Loader2 size={28} className="animate-spin text-purple-600 mx-auto mb-3" />
          <p className="text-slate-500 font-semibold text-sm">Loading details...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">
            {/* Title */}
            <div className="space-y-1.5">
              <label className={labelCls}>Title <span className="text-rose-500">*</span></label>
              <input
                type="text"
                placeholder="e.g. Tactical Puzzles Set #12"
                className={inputCls}
                value={form.title}
                onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>

            {/* Type */}
            <div className="space-y-2">
              <label className={labelCls}>Type</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                {Object.entries(TYPE_META).map(([key, meta]) => {
                  const Icon = meta.icon;
                  const isSelected = form.assignment_type === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setForm(prev => ({ ...prev, assignment_type: key }))}
                      className={cn(
                        'flex flex-col items-center gap-1.5 p-3 rounded-2xl border text-[10px] font-bold tracking-tight transition-all cursor-pointer',
                        isSelected 
                          ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-sm' 
                          : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                      )}
                    >
                      <Icon size={16} />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Assign To Scope */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Assign To</label>
                <select
                  className={selectCls}
                  value={form.scope}
                  onChange={e => setForm(prev => ({ ...prev, scope: e.target.value }))}
                >
                  <option value="batch">Full Batch</option>
                  <option value="individual">Individual Student</option>
                </select>
              </div>

              <div className="space-y-1.5">
                {form.scope === 'batch' ? (
                  <>
                    <label className={labelCls}>Batch</label>
                    <select
                      className={selectCls}
                      value={form.batch_id}
                      onChange={e => setForm(prev => ({ ...prev, batch_id: e.target.value }))}
                    >
                      <option value="">All Batches</option>
                      {batches.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <label className={labelCls}>Student</label>
                    <select
                      className={selectCls}
                      value={form.student_id}
                      onChange={e => setForm(prev => ({ ...prev, student_id: e.target.value }))}
                    >
                      <option value="">Select Student</option>
                      {students.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            </div>

            {/* Assigned Coach & Due Date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Assigned Coach</label>
                <select
                  className={selectCls}
                  value={form.coach_id}
                  onChange={e => setForm(prev => ({ ...prev, coach_id: e.target.value }))}
                >
                  <option value="">Any coach</option>
                  {coaches.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className={labelCls}>Due Date</label>
                <input
                  type="date"
                  className={inputCls}
                  value={form.due_date}
                  onChange={e => setForm(prev => ({ ...prev, due_date: e.target.value }))}
                />
              </div>
            </div>

            {/* Resource URL */}
            <div className="space-y-1.5">
              <label className={labelCls}>Resource Link (Optional)</label>
              <input
                type="url"
                placeholder="e.g. Lichess study link, pdf url, video url"
                className={inputCls}
                value={form.resource_url}
                onChange={e => setForm(prev => ({ ...prev, resource_url: e.target.value }))}
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className={labelCls}>Description (Optional)</label>
              <textarea
                placeholder="Notes, instructions or descriptions..."
                rows={3}
                className={inputCls}
                value={form.description}
                onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            {/* PGN Content (for opening / game analysis / puzzle) */}
            {(form.assignment_type === 'puzzle' || form.assignment_type === 'opening' || form.assignment_type === 'game_analysis' || form.assignment_type === 'pgn') && (
              <div className="space-y-1.5">
                <label className={labelCls}>PGN Content (Optional)</label>
                <textarea
                  placeholder="Paste chess game PGN here..."
                  rows={4}
                  className="font-mono text-xs w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                  value={form.pgn_content}
                  onChange={e => setForm(prev => ({ ...prev, pgn_content: e.target.value }))}
                />
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 bg-purple-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {isEdit ? 'Save Changes' : 'Save Homework'}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default NewHomeworkPage;
