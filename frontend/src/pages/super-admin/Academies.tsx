import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  CheckCircle, 
  ExternalLink, 
  ShieldAlert,
  Trash2,
  Plus,
  Loader2,
  Clock,
  MoreVertical,
  Globe,
  Mail,
  Zap,
  X,
  School,
  CreditCard
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import ManagePlanModal from '../../components/super-admin/ManagePlanModal';

interface Academy {
  id: string;
  academy_name: string;
  slug: string;
  status: string;
  subscription_plan?: string;
  created_at: string;
  owner?: {
    email: string;
  };
}

const Academies: React.FC = () => {
  const [academies, setAcademies] = useState<Academy[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [selectedAcademy, setSelectedAcademy] = useState<Academy | null>(null);
  const [onboardForm, setOnboardForm] = useState({ name: '', slug: '', email: '' });
  const { toast } = useToast();

  useEffect(() => {
    loadAcademies();
  }, []);

  const loadAcademies = async () => {
    try {
      const data = await fetchWithAuth('/superadmin/academies');
      setAcademies(data);
    } catch (err) {
      console.error('Failed to load academies:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    setUpdatingId(id);
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/academy/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      toast(`Academy has been ${status}`, 'success');
      await loadAcademies();
    } catch (err) {
      console.error('Update failed:', err);
      toast('Failed to update status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleFreeAccess = async (id: string) => {
    if (!window.confirm('Grant free Pro access to this academy?')) return;
    setUpdatingId(id);
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/academy/${id}/free-access`, {
        method: 'POST'
      });
      toast('Free Pro access granted successfully', 'success');
      await loadAcademies();
    } catch (err) {
      console.error('Action failed:', err);
      toast('Failed to grant free access', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleBlock = async (id: string) => {
    if (!window.confirm('Are you sure you want to block this academy? they will lose all access.')) return;
    setUpdatingId(id);
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/academy/${id}/block`, {
        method: 'POST'
      });
      toast('Academy has been blocked', 'success');
      await loadAcademies();
    } catch (err) {
      console.error('Action failed:', err);
      toast('Failed to block academy', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('CRITICAL: This will permanently delete the academy and all its data. This cannot be undone. Proceed?')) return;
    setUpdatingId(id);
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/academy/${id}`, {
        method: 'DELETE'
      });
      toast('Academy permanently deleted', 'success');
      await loadAcademies();
    } catch (err) {
      console.error('Delete failed:', err);
      toast('Failed to delete academy', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOnboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingId('onboarding');
    try {
      await fetchWithAuth('/superadmin/academies/onboard', {
        method: 'POST',
        body: JSON.stringify(onboardForm)
      });
      
      toast('Academy onboarded and owner account prepared!', 'success');
      setShowOnboardModal(false);
      setOnboardForm({ name: '', slug: '', email: '' });
      await loadAcademies();
    } catch (err: any) {
      console.error('Onboarding failed:', err);
      toast(err.message || 'Failed to onboard academy', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredAcademies = academies.filter(a => {
    const s = search.toLowerCase();
    return (a.academy_name || '').toLowerCase().includes(s) ||
           (a.slug || '').toLowerCase().includes(s) ||
           (a.owner?.email || '').toLowerCase().includes(s);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-sm font-bold text-slate-900 tracking-tight">Academy Management</h1>
          <p className="text-[11px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Manage tenants and system status</p>
        </div>
        <button 
          onClick={() => setShowOnboardModal(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          Onboard Academy
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Search by name, slug, or owner email..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-transparent rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-100 transition-all outline-none"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-all border border-transparent hover:border-slate-200">
          <Filter className="w-4 h-4" />
          Filter
        </button>
      </div>

      {/* Responsive Academies List */}
      {/* Academies Row Grid */}
      <div className="flex flex-col gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm animate-pulse flex items-center gap-6">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 shrink-0" />
              <div className="flex-1 space-y-3">
                <div className="w-48 h-5 bg-slate-100 rounded" />
                <div className="w-32 h-3 bg-slate-100 rounded" />
              </div>
              <div className="w-32 h-10 bg-slate-100 rounded-xl" />
            </div>
          ))
        ) : filteredAcademies.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-3xl border border-slate-100">
            <School className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <h3 className="text-sm font-bold text-slate-900">No Academies Found</h3>
            <p className="text-xs text-slate-500 mt-1">Try adjusting your search or filters</p>
          </div>
        ) : filteredAcademies.map((academy) => (
          <div key={academy.id} className="group bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 relative flex flex-col md:flex-row md:items-center gap-6">
            {/* Visual Indicator & Icon */}
            <div className="flex items-center gap-4 shrink-0">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center font-bold text-white text-xl shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-500">
                {academy.academy_name.charAt(0)}
              </div>
              <div className="md:hidden flex-1">
                <h3 className="text-base font-bold text-slate-900 truncate tracking-tight">{academy.academy_name}</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">/{academy.slug}</p>
              </div>
            </div>

            {/* Content Section */}
            <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center gap-6 md:gap-8">
              <div className="hidden md:block w-48 shrink-0">
                <h3 className="text-base font-bold text-slate-900 truncate tracking-tight">{academy.academy_name}</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">/{academy.slug}</p>
              </div>

              <div className="grid grid-cols-2 md:flex md:items-center gap-4 md:gap-8 flex-1">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</p>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider ${
                    academy.status === 'approved' 
                      ? 'bg-green-50 text-green-700 border-green-100' 
                      : academy.status === 'suspended'
                      ? 'bg-red-50 text-red-700 border-red-100'
                      : 'bg-amber-50 text-amber-700 border-amber-100'
                  }`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${academy.status === 'approved' ? 'bg-green-500' : academy.status === 'suspended' ? 'bg-red-500' : 'bg-amber-500'}`} />
                    {academy.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Plan</p>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase tracking-wider">
                    {academy.subscription_plan || 'Trial'}
                  </span>
                </div>

                <div className="space-y-1 hidden lg:block">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Owner</p>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Mail size={12} className="text-slate-400" />
                    <span className="truncate max-w-[120px]">{academy.owner?.email || 'N/A'}</span>
                  </div>
                </div>

                <div className="space-y-1 hidden xl:block">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Joined</p>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Clock size={12} className="text-slate-400" />
                    <span>{new Date(academy.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Dropdown */}
            <div className="absolute top-4 right-4 md:static">
              <div className="relative">
                <button 
                  onClick={() => setOpenDropdown(openDropdown === academy.id ? null : academy.id)}
                  className={`p-2.5 rounded-xl transition-all ${openDropdown === academy.id ? 'bg-slate-100 text-slate-900 shadow-inner' : 'text-slate-400 hover:bg-slate-50 border border-transparent hover:border-slate-200'}`}
                >
                  <MoreVertical size={20} />
                </button>

                {openDropdown === academy.id && (
                  <div className="absolute right-0 top-12 w-60 bg-white rounded-2xl shadow-2xl border border-slate-200 z-[100] py-2 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200 ring-4 ring-black/5">
                    <div className="px-4 py-2 border-b border-slate-50 mb-1">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Management Actions</p>
                    </div>
                    
                    <button 
                      onClick={() => window.open(`https://${academy.slug}.academyflow.com`, '_blank')}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-all"
                    >
                      <ExternalLink size={16} className="text-slate-400" /> Visit Academy
                    </button>
                    
                    <button 
                      onClick={() => {
                        setSelectedAcademy(academy);
                        setShowPlanModal(true);
                        setOpenDropdown(null);
                      }}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-all"
                    >
                      <CreditCard size={16} className="text-slate-400" /> Update Plan
                    </button>

                    <div className="h-[1px] bg-slate-100 my-2" />
                    
                    <button 
                      onClick={() => handleFreeAccess(academy.id)}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-all"
                    >
                      <Zap size={16} className="text-amber-500" /> Grant Pro Access
                    </button>

                    {academy.status !== 'approved' && (
                      <button 
                        onClick={() => handleUpdateStatus(academy.id, 'approved')}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-green-600 transition-all"
                      >
                        <CheckCircle size={16} className="text-green-500" /> Approve Academy
                      </button>
                    )}

                    {academy.status === 'approved' && (
                      <button 
                        onClick={() => handleBlock(academy.id)}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-amber-600 transition-all"
                      >
                        <ShieldAlert size={16} className="text-amber-500" /> Block Access
                      </button>
                    )}

                    <div className="h-[1px] bg-slate-100 my-2" />
                    
                    <button 
                      onClick={() => handleDelete(academy.id)}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-all"
                    >
                      <Trash2 size={16} className="text-red-400" /> Remove Academy
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Onboard Modal */}
      {showOnboardModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="p-8">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
                    <School className="text-white" size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Onboard Academy</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Initialize new tenant</p>
                  </div>
                </div>
                <button onClick={() => setShowOnboardModal(false)} className="p-2 text-slate-400 hover:bg-slate-50 rounded-xl">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleOnboard} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Academy Name</label>
                  <div className="relative">
                    <School className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      required
                      type="text" 
                      placeholder="e.g. Master Chess Academy"
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-transparent rounded-2xl text-sm font-bold focus:ring-2 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-100 transition-all outline-none"
                      value={onboardForm.name}
                      onChange={e => setOnboardForm({...onboardForm, name: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Subdomain Slug</label>
                  <div className="relative">
                    <Globe className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      required
                      type="text" 
                      placeholder="e.g. master-chess"
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-transparent rounded-2xl text-sm font-bold focus:ring-2 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-100 transition-all outline-none"
                      value={onboardForm.slug}
                      onChange={e => setOnboardForm({...onboardForm, slug: e.target.value.toLowerCase().replace(/\s+/g, '-')})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Owner Email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      required
                      type="email" 
                      placeholder="owner@academy.com"
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-transparent rounded-2xl text-sm font-bold focus:ring-2 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-100 transition-all outline-none"
                      value={onboardForm.email}
                      onChange={e => setOnboardForm({...onboardForm, email: e.target.value})}
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={!!updatingId}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-600/20 active:scale-95 disabled:opacity-50 mt-4 flex items-center justify-center gap-2"
                >
                  {updatingId === 'onboarding' ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                  Initialize Academy
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Manage Plan Modal */}
      {showPlanModal && selectedAcademy && (
        <ManagePlanModal
          isOpen={showPlanModal}
          onClose={() => {
            setShowPlanModal(false);
            setSelectedAcademy(null);
          }}
          academy={{
            id: selectedAcademy!.id,
            academy_name: selectedAcademy!.academy_name || 'Selected Academy',
            subscription_plan: selectedAcademy!.subscription_plan || 'Starter',
            status: selectedAcademy!.status || 'pending'
          }}
          onUpdate={loadAcademies}
        />
      )}
    </div>
  );
};

export default Academies;
