import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, Shield, RefreshCcw, 
  Search, Trash2, Edit2, Clock,
  MoreVertical, ShieldCheck
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { cn } from '../lib/utils';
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
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <Shield size={20} strokeWidth={2.5} />
            </div>
            Coaches Directory
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {(role === 'Admin' || role === 'Owner') && (
            <button
              onClick={() => { setEditingCoach(null); setIsModalOpen(true); }}
              className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md"
            >
              <Plus size={14} />
              Add Coach
            </button>
          )}
          <button
            onClick={loadCoaches}
            className="p-2 bg-white text-slate-400 hover:text-blue-600 rounded-lg border border-slate-200 shadow-sm transition-all"
          >
            <RefreshCcw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar: Search and Filters */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2">
            {!loading && `${coaches.length} coach${coaches.length !== 1 ? 'es' : ''} listed`}
          </div>

          <div className="relative w-full sm:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500" size={14} />
            <input 
              type="text" 
              placeholder="Search coaches..." 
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
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Coach Name</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Specialization</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Experience</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Availability</th>
                <th className="px-5 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-32" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-24" /></td>
                    <td className="px-5 py-3"><div className="h-4 bg-slate-100 rounded w-16" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-full w-20" /></td>
                    <td className="px-5 py-3"><div className="h-6 bg-slate-100 rounded-md w-8 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredCoaches.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                      <Shield size={20} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">No Coaches Found</p>
                    <p className="text-xs text-slate-500 mt-1">Add a new coach to start managing availability.</p>
                  </td>
                </tr>
              ) : (
                filteredCoaches.map((coach, idx) => {
                  const status = getStatusConfig(coach.availability_status);
                  const isLastRows = idx >= filteredCoaches.length - 2 && filteredCoaches.length > 3;
                  return (
                    <tr key={coach.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setDetailCoach(coach)}>
                          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xs shrink-0">
                            {coach.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{coach.name}</span>
                            <span className="text-[10px] text-slate-400 block font-medium">{coach.email} {coach.phone && `• ${coach.phone}`}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-bold text-slate-700">
                          {coach.specialization || 'Chess Coach'}
                        </span>
                        {coach.is_frozen && (
                          <span className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-200">
                            Frozen
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-semibold text-slate-600">
                          {coach.experience_years || 0} Years
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider border gap-1.5", status.color, status.bg, "border-current/15")}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", status.dot)} />
                          {coach.availability_status || 'Available'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right relative">
                        <button 
                          onClick={() => setActiveMenu(activeMenu === coach.id ? null : coach.id)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {activeMenu === coach.id && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                            <div className={cn(
                              "absolute right-8 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left",
                              isLastRows ? "bottom-0 mb-8 origin-bottom-right" : "top-2 mt-0 origin-top-right"
                            )}>
                              <button onClick={() => { setDetailCoach(coach); setActiveMenu(null); }}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <ShieldCheck size={14} className="text-slate-400" /> View Details
                              </button>
                              <button onClick={() => handleEdit(coach)}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <Edit2 size={14} className="text-slate-400" /> Edit
                              </button>
                              <button onClick={() => { toggleAvailability(coach); setActiveMenu(null); }}
                                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                <Clock size={14} className="text-amber-500" /> Toggle Status
                              </button>
                              {(role === 'Admin' || role === 'Owner') && (
                                <button onClick={() => { toggleFreeze(coach); setActiveMenu(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                                  <Shield size={14} className="text-blue-500" /> {coach.is_frozen ? 'Unfreeze' : 'Freeze'}
                                </button>
                              )}
                              <div className="h-px bg-slate-100 my-1 mx-2" />
                              {(role === 'Admin' || role === 'Owner') && (
                                <button onClick={() => { handleDelete(coach.id); setActiveMenu(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2">
                                  <Trash2 size={14} /> Delete
                                </button>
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
