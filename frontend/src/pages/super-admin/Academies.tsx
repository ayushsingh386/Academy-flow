import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  CheckCircle, 
  XCircle, 
  ExternalLink, 
  ShieldAlert,
  Trash2,
  User,
  Plus,
  Loader2,
  Clock
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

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

  const filteredAcademies = academies.filter(a => 
    a.academy_name.toLowerCase().includes(search.toLowerCase()) ||
    a.slug.toLowerCase().includes(search.toLowerCase()) ||
    a.owner?.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleFreeAccess = async (id: string) => {
    if (!window.confirm('Grant free Pro access to this academy?')) return;
    setUpdatingId(id);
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academy Management</h1>
          <p className="text-slate-500">Manage tenants, approvals, and system status</p>
        </div>
        <button className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-sm">
          <Plus className="w-5 h-5" />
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
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-all">
          <Filter className="w-4 h-4" />
          Filter
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Academy</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Owner</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Plan</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Created</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                    Loading academies...
                  </td>
                </tr>
              ) : filteredAcademies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    No academies found matching your search.
                  </td>
                </tr>
              ) : filteredAcademies.map((academy) => (
                <tr key={academy.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center font-bold text-indigo-600 uppercase">
                        {academy.academy_name.charAt(0)}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{academy.academy_name}</div>
                        <div className="text-xs text-slate-500">/{academy.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="p-1 bg-slate-100 rounded text-slate-500">
                        <User className="w-3 h-3" />
                      </div>
                      <span className="text-sm text-slate-600">{academy.owner?.email || 'N/A'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-100 uppercase">
                      {academy.subscription_plan || 'Trial'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                      academy.status === 'approved' 
                        ? 'bg-green-50 text-green-700 border-green-100' 
                        : academy.status === 'suspended'
                        ? 'bg-red-50 text-red-700 border-red-100'
                        : 'bg-amber-50 text-amber-700 border-amber-100'
                    } capitalize`}>
                      {academy.status === 'approved' ? <CheckCircle className="w-3 h-3" /> : academy.status === 'suspended' ? <ShieldAlert className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {academy.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">
                    {new Date(academy.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => handleFreeAccess(academy.id)}
                        disabled={!!updatingId}
                        className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Give Free Pro Access"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                      {academy.status !== 'approved' && (
                        <button 
                          onClick={() => handleUpdateStatus(academy.id, 'approved')}
                          disabled={!!updatingId}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Approve Academy"
                        >
                          <CheckCircle className="w-5 h-5" />
                        </button>
                      )}
                      {academy.status === 'approved' && (
                        <button 
                          onClick={() => handleBlock(academy.id)}
                          disabled={!!updatingId}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Block Academy"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      )}
                      <button 
                        className="p-2 text-slate-400 hover:bg-slate-50 rounded-lg transition-colors"
                        title="View Academy Site"
                        onClick={() => window.open(`https://${academy.slug}.academyflow.com`, '_blank')}
                      >
                        <ExternalLink className="w-5 h-5" />
                      </button>
                      <button 
                        className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Academy"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Academies;
