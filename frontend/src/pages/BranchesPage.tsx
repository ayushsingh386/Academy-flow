import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { 
  Building2, Plus, Edit2, Trash2, MapPin, Phone, CheckCircle, XCircle, Search
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

interface Branch {
  id: string;
  name: string;
  address: string | null;
  contact_number: string | null;
  is_active: boolean;
  mode: 'offline' | 'online' | 'hybrid';
}

const BranchesPage: React.FC = () => {
  const { academy } = useAuth();
  const { toast } = useToast();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    contact_number: '',
    mode: 'offline' as 'offline' | 'online' | 'hybrid',
    is_active: true
  });

  const loadBranches = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/branches');
      setBranches(data || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load branches', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (academy) loadBranches();
  }, [academy, loadBranches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingBranch) {
        await fetchWithAuth(`/branches/${editingBranch.id}`, {
          method: 'PATCH',
          body: JSON.stringify(formData),
        });
        toast('Branch updated successfully', 'success');
      } else {
        await fetchWithAuth('/branches', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
        toast('Branch created successfully', 'success');
      }
      setShowModal(false);
      loadBranches();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An error occurred', 'error');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete branch ${name}? This action cannot be undone.`)) return;
    try {
      await fetchWithAuth(`/branches/${id}`, { method: 'DELETE' });
      toast('Branch deleted successfully', 'success');
      loadBranches();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An error occurred', 'error');
    }
  };

  const openAddModal = () => {
    setEditingBranch(null);
    setFormData({ name: '', address: '', contact_number: '', mode: 'offline', is_active: true });
    setShowModal(true);
  };

  const openEditModal = (branch: Branch) => {
    setEditingBranch(branch);
    setFormData({
      name: branch.name,
      address: branch.address || '',
      contact_number: branch.contact_number || '',
      mode: branch.mode || 'offline',
      is_active: branch.is_active
    });
    setShowModal(true);
  };

  const filteredBranches = branches.filter(b => 
    b.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto px-4 py-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-100 text-blue-600 mb-1">
            <Building2 size={10} className="animate-pulse" />
            <span className="text-[9px] font-extrabold uppercase tracking-wider">Multi-Branch Setup</span>
          </div>
          <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight italic">
            ACADEMY <span className="text-blue-600">BRANCHES</span>
          </h1>
          <p className="text-[10px] md:text-xs text-slate-400 font-medium uppercase tracking-wider">
            Manage your academy locations and centers
          </p>
        </div>
        <button 
          onClick={openAddModal}
          className="group relative px-4 py-2 bg-blue-600 text-white rounded-xl font-extrabold text-[10px] uppercase tracking-wider overflow-hidden shadow-md shadow-blue-600/10 active:scale-95 transition-all w-full sm:w-auto"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
          <span className="relative flex items-center justify-center gap-2">
            <Plus size={14} /> ADD NEW BRANCH
          </span>
        </button>
      </div>

      {/* Control Bar */}
      <div className="bg-white px-4 py-2.5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 focus-within:bg-white focus-within:border-blue-200 focus-within:ring-2 focus-within:ring-blue-50 transition-all">
          <Search size={14} className="text-slate-400" />
          <input 
            type="text"
            placeholder="Search branches..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent border-none outline-none text-xs font-semibold text-slate-900 w-full placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-36 bg-slate-50 animate-pulse rounded-2xl border border-slate-100" />
          ))}
        </div>
      ) : filteredBranches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center shadow-sm">
          <div className="w-16 h-16 bg-blue-50 rounded-xl flex items-center justify-center mx-auto mb-4 text-blue-500">
            <Building2 size={28} />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 mb-1 italic">NO BRANCHES FOUND</h3>
          <p className="text-slate-400 text-xs font-medium">Add a new branch to start expanding your academy footprint.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBranches.map(branch => (
            <motion.div 
              key={branch.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl flex items-center justify-center border border-slate-200 text-blue-600 shadow-inner group-hover:scale-105 transition-transform">
                  <Building2 size={18} />
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  {branch.is_active ? (
                    <span className="px-2 py-0.5 bg-green-50 text-green-600 rounded-md text-[9px] font-bold uppercase tracking-wider border border-green-100 flex items-center gap-1">
                      <CheckCircle size={8} /> Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-slate-50 text-slate-500 rounded-md text-[9px] font-bold uppercase tracking-wider border border-slate-200 flex items-center gap-1">
                      <XCircle size={8} /> Inactive
                    </span>
                  )}
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                    branch.mode === 'online' 
                      ? 'bg-purple-50 text-purple-600 border-purple-100' 
                      : branch.mode === 'hybrid'
                      ? 'bg-amber-50 text-amber-600 border-amber-100'
                      : 'bg-blue-50 text-blue-600 border-blue-100'
                  }`}>
                    {branch.mode || 'offline'}
                  </span>
                </div>
              </div>
              
              <h3 className="text-base font-extrabold text-slate-900 mb-2">{branch.name}</h3>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-start gap-2">
                  <MapPin size={12} className="text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-xs font-medium text-slate-500 leading-normal">{branch.address || 'No address provided'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Phone size={12} className="text-slate-400 shrink-0" />
                  <p className="text-xs font-medium text-slate-500">{branch.contact_number || 'N/A'}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => openEditModal(branch)}
                  className="flex-1 py-2 bg-slate-50 hover:bg-blue-50 text-slate-500 hover:text-blue-600 rounded-lg text-[9px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors border border-slate-100 hover:border-blue-100"
                >
                  <Edit2 size={12} /> Edit
                </button>
                <button 
                  onClick={() => handleDelete(branch.id, branch.name)}
                  className="py-2 px-3 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors border border-slate-100 hover:border-rose-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xl font-black uppercase tracking-tight italic">
                {editingBranch ? 'Modify Branch' : 'Add New Branch'}
              </h2>
              <button 
                onClick={() => setShowModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors"
              >
                <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch Name *</label>
                <input 
                  type="text" 
                  required
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all"
                  placeholder="e.g. Downtown Center"
                />
              </div>
              
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Address</label>
                <textarea 
                  rows={3}
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all resize-none"
                  placeholder="Full physical address"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Contact Number</label>
                <input 
                  type="text" 
                  value={formData.contact_number}
                  onChange={e => setFormData({...formData, contact_number: e.target.value})}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200 transition-all"
                  placeholder="+1 234 567 8900"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch Mode</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['offline', 'online', 'hybrid'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFormData({ ...formData, mode: m })}
                      className={`py-3 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all ${
                        formData.mode === m
                          ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/20'
                          : 'bg-slate-50 text-slate-600 border-slate-100 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100 cursor-pointer" onClick={() => setFormData({...formData, is_active: !formData.is_active})}>
                <div className={`w-12 h-6 rounded-full relative transition-colors ${formData.is_active ? 'bg-blue-600' : 'bg-slate-300'}`}>
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${formData.is_active ? 'right-1' : 'left-1'}`} />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-900">Branch Status</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{formData.is_active ? 'Active' : 'Inactive'}</p>
                </div>
              </div>

              <div className="pt-4 flex gap-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-4 bg-slate-50 text-slate-600 font-black text-[11px] uppercase tracking-widest rounded-2xl hover:bg-slate-100 transition-all">Cancel</button>
                <button type="submit" className="flex-[2] py-4 bg-blue-600 text-white font-black text-[11px] uppercase tracking-[0.2em] rounded-2xl hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 active:scale-95">
                  {editingBranch ? 'Update Branch' : 'Create Branch'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default BranchesPage;
