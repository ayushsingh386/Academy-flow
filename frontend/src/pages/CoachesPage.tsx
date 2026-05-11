import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, Shield, RefreshCcw, 
  Search, Trash2, Edit2, Clock,
  MoreVertical, ShieldCheck
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import AddCoachModal from '../components/AddCoachModal';
import CoachDetailModal from '../components/CoachDetailModal';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';

interface Coach {
  id: string;
  name: string;
  email: string;
  phone: string;
  experience_years?: number;
  specialization?: string;
  time_slot?: string;
  availability_status?: 'Available' | 'Not Available' | 'Class' | 'Demo';
  completed_sessions?: number;
  is_frozen?: boolean;
}

const CoachesPage: React.FC = () => {
  const { role } = useAuth();
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoach, setEditingCoach] = useState<Coach | null>(null);
  const [detailCoach, setDetailCoach] = useState<Coach | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const loadCoaches = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/coaches');
      setCoaches(data || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCoaches();
  }, [loadCoaches]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this coach?')) return;
    try {
      await fetchWithAuth(`/coaches/${id}`, { method: 'DELETE' });
      toast('Coach removed successfully', 'success');
      loadCoaches();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const toggleAvailability = async (coach: Coach) => {
    const statuses: ('Available' | 'Not Available' | 'Class' | 'Demo')[] = ['Available', 'Not Available', 'Class', 'Demo'];
    const currentIndex = statuses.indexOf(coach.availability_status || 'Available');
    const nextStatus = statuses[(currentIndex + 1) % statuses.length];

    try {
      await fetchWithAuth(`/coaches/${coach.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ availability_status: nextStatus })
      });
      loadCoaches();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const getStatusConfig = (status?: string) => {
    switch (status) {
      case 'Available': return { color: 'text-emerald-600', bg: 'bg-emerald-50', dot: 'bg-emerald-500' };
      case 'Not Available': return { color: 'text-rose-600', bg: 'bg-rose-50', dot: 'bg-rose-500' };
      case 'Class': return { color: 'text-blue-600', bg: 'bg-blue-50', dot: 'bg-blue-500' };
      case 'Demo': return { color: 'text-amber-600', bg: 'bg-amber-50', dot: 'bg-amber-500' };
      default: return { color: 'text-emerald-600', bg: 'bg-emerald-50', dot: 'bg-emerald-500' };
    }
  };
  
  const toggleFreeze = async (coach: Coach) => {
    try {
      await fetchWithAuth(`/coaches/${coach.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_frozen: !coach.is_frozen })
      });
      toast(`Availability ${!coach.is_frozen ? 'frozen' : 'unfrozen'} successfully`, 'success');
      loadCoaches();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An unknown error occurred', 'error');
    }
  };

  const handleEdit = (coach: Coach) => {
    setEditingCoach(coach);
    setIsModalOpen(true);
    setActiveMenu(null);
  };

  const filteredCoaches = coaches.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Shield className="text-blue-600" size={24} />
            Coaches
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Manage your coaches and see who is free
          </p>
        </div>

        <div className="flex items-center gap-3 relative">
          <div className="relative group min-w-[240px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={16} />
            <input
              type="text"
              placeholder="Search coaches..."
              className="pl-12 pr-4 py-2.5 w-full bg-slate-50/50 border border-slate-100 rounded-xl text-sm font-medium focus:bg-white focus:ring-4 focus:ring-blue-50/5 outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {(role === 'Admin' || role === 'Owner') && (
            <button
              onClick={() => { setEditingCoach(null); setIsModalOpen(true); }}
              className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group"
            >
              <Plus size={14} className="group-hover:rotate-90 transition-transform" />
              Add Coach
            </button>
          )}
          <button
            onClick={loadCoaches}
            className="p-2.5 bg-white border border-slate-100 text-slate-400 hover:text-blue-600 rounded-xl shadow-sm transition-all hover:bg-blue-50"
          >
            <RefreshCcw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          [...Array(6)].map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-[1.5rem] border border-slate-100 animate-pulse" />
          ))
        ) : filteredCoaches.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center bg-white rounded-[2.5rem] border border-slate-100 shadow-sm animate-in fade-in duration-500">
            <img 
              src="/illustrations/empty-coaches.png" 
              alt="No Coaches" 
              className="w-64 h-64 object-contain opacity-80"
            />
            <div className="text-center -mt-4">
              <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">No Coaches Found</p>
              <p className="text-[11px] font-medium text-slate-400 mt-1 max-w-[240px]">
                Add your first coach to start managing batches and availability.
              </p>
            </div>
          </div>
        ) : (
          filteredCoaches.map((coach) => {
            const status = getStatusConfig(coach.availability_status);
            return (
              <div key={coach.id} className="bg-white p-5 rounded-[1.5rem] border border-slate-100 hover:border-blue-200 transition-all shadow-sm hover:shadow-md flex items-center justify-between group">
                <div className="flex items-center gap-5 cursor-pointer flex-1" onClick={() => setDetailCoach(coach)}>
                  <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center font-semibold text-slate-400 text-lg uppercase shadow-sm group-hover:bg-blue-50 group-hover:border-blue-100 transition-all">
                    {coach.name.charAt(0)}
                  </div>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">{coach.name}</h3>
                    <div className="flex items-center gap-3">
                      <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-widest border shadow-sm ${status.bg} ${status.color} border-current/10`}>
                        {coach.availability_status || 'Available'}
                      </span>
                      <span className="w-1 h-1 rounded-full bg-slate-200" />
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                        {coach.specialization || 'Chess Coach'}
                      </span>
                      {coach.is_frozen && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-200">
                          <Shield size={8} /> Frozen
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="hidden md:flex flex-col items-end min-w-[120px]">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1">Experience</p>
                    <p className="text-xs font-semibold text-slate-700">{coach.experience_years || 0} Years</p>
                  </div>
                  <div className="w-px h-8 bg-slate-100 hidden md:block" />
                  <div className="relative">
                    <button 
                      onClick={() => setActiveMenu(activeMenu === coach.id ? null : coach.id)}
                      className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                    >
                      <MoreVertical size={20} />
                    </button>

                    {activeMenu === coach.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                        <div className="absolute right-0 top-12 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200">
                          <button onClick={() => { setDetailCoach(coach); setActiveMenu(null); }}
                            className="w-full px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                            <ShieldCheck size={14} /> View Details
                          </button>
                          <button onClick={() => handleEdit(coach)}
                            className="w-full px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                            <Edit2 size={14} /> Edit
                          </button>
                          <button onClick={() => { toggleAvailability(coach); setActiveMenu(null); }}
                            className="w-full px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-600 hover:text-amber-600 hover:bg-amber-50 flex items-center gap-3 transition-colors">
                            <Clock size={14} /> Toggle Status
                          </button>
                          {(role === 'Admin' || role === 'Owner') && (
                            <button onClick={() => { toggleFreeze(coach); setActiveMenu(null); }}
                              className="w-full px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                              <Shield size={14} /> {coach.is_frozen ? 'Unfreeze Schedule' : 'Freeze Schedule'}
                            </button>
                          )}
                          <div className="my-1 border-t border-slate-50" />
                          {(role === 'Admin' || role === 'Owner') && (
                            <button onClick={() => { handleDelete(coach.id); setActiveMenu(null); }}
                              className="w-full px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors">
                              <Trash2 size={14} /> Delete
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AddCoachModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => { loadCoaches(); toast(editingCoach ? 'Coach updated' : 'Coach added', 'success'); }}
        coach={editingCoach || undefined}
      />

      {detailCoach && (
        <CoachDetailModal
          coach={detailCoach}
          isOpen={!!detailCoach}
          onClose={() => setDetailCoach(null)}
          onUpdate={loadCoaches}
        />
      )}
    </div>
  );
};

export default CoachesPage;
