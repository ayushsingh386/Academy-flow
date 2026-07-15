import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { ChevronLeft, Save, Loader2 } from 'lucide-react';

interface Student {
  id: string;
  name: string;
  level: string;
  coach_id?: string | null;
  batch_id?: string | null;
}

const QuickAssignPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type') === 'batch' ? 'batch' : 'coach';
  
  const { toast } = useToast();

  const [student, setStudent] = useState<Student | null>(null);
  const [items, setItems] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const endpoint = type === 'coach' ? '/coaches' : '/batches';
        const [studentData, itemsData] = await Promise.all([
          fetchWithAuth(`/students/${id}`),
          fetchWithAuth(endpoint).catch(() => []),
        ]);

        setStudent(studentData);
        setItems(itemsData || []);
        
        if (studentData) {
          setSelectedId(
            type === 'coach' ? studentData.coach_id || '' : studentData.batch_id || ''
          );
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load details', 'error');
        navigate('/students');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id, type, navigate, toast]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;

    setSubmitting(true);
    try {
      const body = type === 'coach' ? { coach_id: selectedId || null } : { batch_id: selectedId || null };
      await fetchWithAuth(`/students/${student.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      toast(`Successfully assigned ${type}`, 'success');
      navigate('/students');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Assignment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const selectCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400 cursor-pointer";
  const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

  return (
    <div className="space-y-5 max-w-lg mx-auto">
      {/* Back button */}
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-purple-600 p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Quick Assign {type === 'coach' ? 'Coach' : 'Batch'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">Assign a coach or Batch to the student's academy profile.</p>
      </div>

      {loading || !student ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg p-12 text-center">
          <Loader2 size={28} className="animate-spin text-purple-600 mx-auto mb-3" />
          <p className="text-slate-500 font-semibold text-sm">Loading details...</p>
        </div>
      ) : (
        <form onSubmit={handleAssign} className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-5">
            {/* Student Info header card */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white font-bold text-lg">
                {student.name[0]}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{student.name}</p>
                <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{student.level}</p>
              </div>
            </div>

            {/* Select field */}
            <div className="space-y-1.5">
              <label className={labelCls}>Select {type === 'coach' ? 'Coach' : 'Batch'}</label>
              <select
                className={selectCls}
                value={selectedId}
                onChange={e => setSelectedId(e.target.value)}
              >
                <option value="">{type === 'coach' ? 'No Coach Assigned' : 'No Batch Assigned'}</option>
                {items.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 bg-purple-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-all cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Assign {type === 'coach' ? 'Coach' : 'Batch'}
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

export default QuickAssignPage;
