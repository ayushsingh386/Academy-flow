import React, { useState, useEffect } from 'react';
import { X, CreditCard, Loader2, CheckCircle } from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

interface ManagePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  academy: {
    id: string;
    academy_name: string;
    subscription_plan: string;
    status: string;
  } | null;
  onUpdate: () => void;
}

const ManagePlanModal: React.FC<ManagePlanModalProps> = ({ isOpen, onClose, academy, onUpdate }) => {
  const [updating, setUpdating] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    if (academy) {
      setSelectedPlan(academy.subscription_plan || 'Starter');
      setSelectedStatus(academy.status || 'pending');
    }
  }, [academy]);

  if (!isOpen || !academy) return null;

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      await fetchWithAuth(`/superadmin/academy/${academy.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          subscription_plan: selectedPlan,
          status: selectedStatus
        })
      });
      toast('Academy plan and status updated', 'success');
      onUpdate();
      onClose();
    } catch (err) {
      toast('Failed to update academy', 'error');
    } finally {
      setUpdating(false);
    }
  };

  const plans = ['Trial', 'Starter', 'Pro', 'Enterprise'];
  const statuses = [
    { value: 'pending', label: 'Pending', color: 'text-amber-600 bg-amber-50' },
    { value: 'approved', label: 'Approved', color: 'text-emerald-600 bg-emerald-50' },
    { value: 'suspended', label: 'Suspended', color: 'text-red-600 bg-red-50' }
  ];

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="relative p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          <button onClick={onClose} className="absolute right-6 top-6 p-2 hover:bg-slate-100 rounded-full transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>

          <div className="pt-2">
            <h4 className="text-[14px] font-bold text-slate-900 leading-none">Manage Academy Plan</h4>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1.5">{academy.academy_name}</p>
          </div>

          <div className="h-px bg-slate-100" />
          {/* Plan Selection */}
          <div className="space-y-3">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Subscription Tier</label>
            <div className="grid grid-cols-2 gap-2">
              {plans.map(plan => (
                <button
                  key={plan}
                  onClick={() => setSelectedPlan(plan)}
                  className={`px-4 py-3 rounded-xl text-sm font-bold border transition-all ${
                    selectedPlan === plan 
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md' 
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {plan}
                </button>
              ))}
            </div>
          </div>

          {/* Status Selection */}
          <div className="space-y-3">
            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Account Status</label>
            <div className="space-y-2">
              {statuses.map(status => (
                <button
                  key={status.value}
                  onClick={() => setSelectedStatus(status.value)}
                  className={`w-full px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-between border transition-all ${
                    selectedStatus === status.value
                      ? 'bg-slate-50 border-slate-900 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${status.color.split(' ')[0]}`} />
                    {status.label}
                  </span>
                  {selectedStatus === status.value && <CheckCircle className="w-4 h-4 text-slate-900" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleUpdate}
            disabled={updating}
            className="flex-1 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {updating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ManagePlanModal;
