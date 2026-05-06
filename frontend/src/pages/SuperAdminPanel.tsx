import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, Globe, CheckCircle, XCircle, 
  Search, Filter, Loader2, 
  CreditCard 
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface AcademyRecord {
  id: string;
  academy_name: string;
  academy_website?: string;
  status: 'pending' | 'approved' | 'rejected';
  subscription_status: 'none' | 'trial' | 'active' | 'expired';
  trial_expires_at?: string;
  created_at: string;
}

const SuperAdminPanel: React.FC = () => {
  const [academies, setAcademies] = useState<AcademyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const { toast } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchWithAuth('/academies/saas/academies');
      setAcademies(data || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load academies', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusUpdate = async (id: string, status: string) => {
    try {
      await fetchWithAuth(`/academies/saas/approve/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      toast(`Academy ${status} successfully`, 'success');
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSubscriptionUpdate = async (id: string, subStatus: string) => {
    try {
      await fetchWithAuth(`/academies/saas/subscription/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ subscription_status: subStatus })
      });
      toast(`Subscription updated to ${subStatus}`, 'success');
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filtered = academies.filter(a => 
    a.academy_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.id.includes(searchTerm)
  );

  const stats = {
    total: academies.length,
    pending: academies.filter(a => a.status === 'pending').length,
    activeSub: academies.filter(a => a.subscription_status === 'active').length
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <div className="flex items-center gap-3 text-rose-500 mb-2">
              <ShieldAlert size={24} />
              <span className="font-bold uppercase tracking-[0.2em] text-xs">Super Admin Verify</span>
            </div>
            <h1 className="text-3xl font-black">Academy Control Center</h1>
          </div>
          <button 
            onClick={loadData}
            className="p-4 bg-slate-800 rounded-2xl hover:bg-slate-700 transition-all border border-slate-700"
          >
            <Loader2 className={cn(loading && "animate-spin")} />
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {[
            { label: 'Total Academies', val: stats.total, icon: <Globe size={20} />, color: 'blue' },
            { label: 'Pending Approvals', val: stats.pending, icon: <Loader2 size={20} />, color: 'amber' },
            { label: 'Paid Subscriptions', val: stats.activeSub, icon: <CreditCard size={20} />, color: 'emerald' },
          ].map((s, i) => (
            <div key={i} className="bg-slate-800/50 border border-slate-700 p-8 rounded-[2rem] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">{s.label}</p>
                <p className="text-3xl font-black">{s.val}</p>
              </div>
              <div className={`w-12 h-12 bg-${s.color}-500/10 text-${s.color}-500 rounded-xl flex items-center justify-center`}>
                {s.icon}
              </div>
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input 
              type="text" 
              placeholder="Search by name or ID..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-4 pl-14 pr-6 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
            />
          </div>
          <button className="px-6 py-4 bg-slate-800 border border-slate-700 rounded-2xl flex items-center gap-2 hover:bg-slate-700 font-bold text-sm">
            <Filter size={18} /> Filters
          </button>
        </div>

        {/* Table */}
        <div className="bg-slate-800/30 border border-slate-700 rounded-[2.5rem] overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-800/50">
                <th className="px-8 py-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Academy Info</th>
                <th className="px-8 py-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status</th>
                <th className="px-8 py-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Subscription</th>
                <th className="px-8 py-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Joined</th>
                <th className="px-8 py-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {filtered.map(a => (
                <tr key={a.id} className="hover:bg-white/5 transition-colors group">
                  <td className="px-8 py-6">
                    <div className="flex flex-col gap-1">
                      <span className="font-bold text-lg">{a.academy_name}</span>
                      <span className="text-[10px] font-mono text-slate-500">{a.id}</span>
                      {a.academy_website && (
                        <a href={a.academy_website} target="_blank" className="text-blue-400 text-xs flex items-center gap-1 hover:underline">
                          <Globe size={12} /> Website
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest",
                      a.status === 'approved' ? "bg-emerald-500/10 text-emerald-500" :
                      a.status === 'pending' ? "bg-amber-500/10 text-amber-500" : "bg-rose-500/10 text-rose-500"
                    )}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-col gap-1">
                      <span className={cn(
                        "font-bold capitalize",
                        a.subscription_status === 'active' ? "text-emerald-400" : "text-slate-400"
                      )}>
                        {a.subscription_status}
                      </span>
                      {a.trial_expires_at && (
                        <span className="text-[10px] text-slate-500">Exp: {new Date(a.trial_expires_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-slate-400 text-sm">
                    {new Date(a.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      {a.status === 'pending' && (
                        <>
                          <button 
                            onClick={() => handleStatusUpdate(a.id, 'approved')}
                            className="p-2 bg-emerald-500/10 text-emerald-500 rounded-lg hover:bg-emerald-500 hover:text-white transition-all"
                            title="Approve"
                          >
                            <CheckCircle size={18} />
                          </button>
                          <button 
                            onClick={() => handleStatusUpdate(a.id, 'rejected')}
                            className="p-2 bg-rose-500/10 text-rose-500 rounded-lg hover:bg-rose-500 hover:text-white transition-all"
                            title="Reject"
                          >
                            <XCircle size={18} />
                          </button>
                        </>
                      )}
                      <button 
                        onClick={() => handleSubscriptionUpdate(a.id, 'active')}
                        className="p-2 bg-blue-500/10 text-blue-500 rounded-lg hover:bg-blue-500 hover:text-white transition-all"
                        title="Force Active Sub"
                      >
                        <CreditCard size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-20 text-center text-slate-500 italic">
              No academies found matching your search.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SuperAdminPanel;
