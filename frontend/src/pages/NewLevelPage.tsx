import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Check, X } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Branch {
  id: string;
  name: string;
}

const NewLevelPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Form states
  const [name, setName] = useState('');
  const [branchId, setBranchId] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Success dialog state
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch branches and level details (if editing)
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        // Load branches for dropdown
        const branchesData = await fetchWithAuth('/branches');
        setBranches(branchesData || []);

        if (id) {
          // Fetch all levels (including inactive ones)
          const levelsList = await fetchWithAuth('/levels?include_inactive=true');
          const found = levelsList?.find((l: any) => l.id === id);
          if (found) {
            setName(found.name || '');
            setBranchId(found.branch_id || '');
            setDescription(found.description || '');
            setIsActive(found.is_active !== false);
          } else {
            toast('Level not found.', 'error');
            navigate('/levels');
          }
        }
      } catch (err: any) {
        toast(err.message || 'Failed to load details.', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id, navigate, toast]);

  // Handle Escape key to close success modal
  useEffect(() => {
    if (!showSuccessModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSuccessModal(false);
        navigate('/levels');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSuccessModal, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast('Level Name is required.', 'error');
      return;
    }
    if (!branchId) {
      toast('Branch for this Level is required.', 'error');
      return;
    }

    setSaving(true);

    const payload = {
      name: name.trim(),
      branch_id: branchId,
      description: description.trim() || null,
      is_active: isActive
    };

    try {
      if (id) {
        await fetchWithAuth(`/levels/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        setSuccessMessage('Level updated successfully');
      } else {
        await fetchWithAuth('/levels', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSuccessMessage('Level created successfully');
      }
      setShowSuccessModal(true);
    } catch (err: any) {
      toast(err.message || 'Failed to save level details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-slate-500 text-sm font-semibold animate-pulse">Loading level details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div>
        <button 
          onClick={() => navigate('/levels')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all"
        >
          <ChevronLeft size={16} />
          Back
        </button>
      </div>

      {/* Header Panel */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary">
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-primary tracking-tight">
            {id ? 'Edit Level' : 'Add Level'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            Define level name and display order for batches and enrollments.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Level Form Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
              Level Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Intermediate 1"
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
              Branch for this Level <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                required
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all appearance-none"
              >
                <option value="">Select...</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                ▼
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
              Description <span className="text-[9px] text-slate-400 font-bold tracking-tight">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide a description of what students learn at this level..."
              className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400 resize-none"
            />
          </div>

          {/* Level Active Checkbox */}
          <div className="flex items-start gap-4 p-5 bg-slate-50 border border-slate-100 rounded-3xl select-none cursor-pointer" onClick={() => setIsActive(!isActive)}>
            <div className="pt-0.5">
              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                isActive ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white'
              }`}>
                {isActive && <Check size={12} strokeWidth={3} />}
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Level Active</p>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">Disable this level to archive it while preserving all related records.</p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/levels')}
            disabled={saving}
            className="px-6 py-3.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-700 shadow-sm transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3.5 bg-primary hover:bg-primary/95 text-white rounded-2xl font-bold text-sm shadow-md shadow-primary/20 transition-all flex items-center gap-2"
          >
            {saving ? 'Saving...' : id ? 'Save Changes' : 'Create'}
          </button>
        </div>
      </form>

      {/* Success Dialog Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl p-8 border border-slate-100 flex flex-col items-start relative animate-in zoom-in-95 duration-200 border-t-8 border-t-emerald-500 overflow-hidden">
            {/* Close button X */}
            <button 
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                navigate('/levels');
              }}
              className="absolute right-6 top-6 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X size={18} />
            </button>

            {/* Success Badge & Icon */}
            <div className="flex items-center">
              <div className="w-12 h-12 rounded-full bg-[#def7ec] text-[#03543f] flex items-center justify-center shrink-0">
                <Check size={22} strokeWidth={3} />
              </div>
              <span className="text-[#03543f] bg-[#def7ec] border border-[#bcf0da] px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ml-3">
                SUCCESS
              </span>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mt-4">
              Success
            </h3>

            <div className="w-full bg-[#f3faf7] border border-[#def7ec] rounded-2xl p-5 text-sm font-semibold text-slate-700 mt-4 leading-relaxed text-left">
              {successMessage}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                navigate('/levels');
              }}
              className="mt-6 px-7 py-3 bg-primary hover:bg-primary/95 text-white rounded-full font-bold text-sm shadow-md transition-all self-end"
            >
              Got it
            </button>

            <span className="text-xs text-slate-400 font-semibold mt-4 text-center block w-full">
              Press Esc to close
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewLevelPage;
