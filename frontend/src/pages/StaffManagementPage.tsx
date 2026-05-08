import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, Shield, 
  Edit2, 
  Loader2, Mail, Phone, MoreVertical,
  Trash2, UserCheck, UserX
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { format } from 'date-fns';

interface Staff {
  id: string;
  username: string;
  full_name: string;
  role: 'Admin' | 'Coach' | 'Sales Person';
  is_active: boolean;
  email?: string;
  phone?: string;
  created_at: string;
  permissions?: string[];
}

interface LoginHistory {
  id: string;
  staff: { username: string; full_name: string };
  login_at: string;
  ip_address: string;
  user_agent: string;
}

const StaffManagementPage: React.FC = () => {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [history, setHistory] = useState<LoginHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'users' | 'history'>('users');
  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    full_name: '',
    role: 'Admin' as Staff['role'],
    email: '',
    phone: '',
    experience_years: '',
    specialization: '',
    permissions: [] as string[]
  });

  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const [staffData, historyData] = await Promise.all([
        fetchWithAuth('/staff'),
        fetchWithAuth('/staff/history')
      ]);
      setStaffList(staffData || []);
      setHistory(historyData || []);
    } catch {
      toast('Failed to load staff data', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingStaff ? 'PATCH' : 'POST';
      const url = editingStaff ? `/staff/${editingStaff.id}` : '/staff';
      
      await fetchWithAuth(url, {
        method,
        body: JSON.stringify(formData)
      });

      toast(editingStaff ? 'Staff updated' : 'Staff added successfully', 'success');
      setShowModal(false);
      setEditingStaff(null);
      setFormData({ username: '', password: '', full_name: '', role: 'Admin', email: '', phone: '', experience_years: '', specialization: '', permissions: [] });
      fetchData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  const toggleStatus = async (staff: Staff) => {
    try {
      await fetchWithAuth(`/staff/${staff.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !staff.is_active })
      });
      toast(`Staff ${staff.is_active ? 'deactivated' : 'activated'}`, 'success');
      fetchData();
    } catch {
      toast('Failed to update status', 'error');
    }
  };

  const handleDelete = async (staff: Staff) => {
    if (!window.confirm(`Are you sure you want to delete ${staff.full_name || staff.username}? This action cannot be undone.`)) return;
    
    try {
      await fetchWithAuth(`/staff/${staff.id}`, {
        method: 'DELETE'
      });
      toast('Staff member removed successfully', 'success');
      fetchData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to delete staff member', 'error');
    }
  };

  const MODULES = [
    'Dashboard', 'Leads', 'Demo Management', 'Manage Staff', 'Students', 
    'Batches', 'Coaches', 'Fees & Money', 'Subscription', 
    'Topics to Teach', 'Homework', 'Messages', 'Reports',
    'Attendance', 'Extra Sessions', 'Emergency Records'
  ];

  const handleRoleChange = (newRole: Staff['role']) => {
    let defaultPerms: string[] = [];
    if (newRole === 'Admin') defaultPerms = ['Reports', 'Fees & Money', 'Attendance', 'Students', 'Batches', 'Coaches', 'Extra Sessions', 'Messages', 'Homework', 'Topics to Teach', 'Dashboard', 'Leads', 'Demo Management', 'Manage Staff'];
    if (newRole === 'Coach') defaultPerms = ['Students', 'Batches', 'Attendance', 'Topics to Teach', 'Homework', 'Extra Sessions', 'Dashboard'];
    if (newRole === 'Sales Person') defaultPerms = ['Leads', 'Demo Management', 'Batches', 'Coaches', 'Dashboard'];
    
    setFormData(prev => ({ ...prev, role: newRole, permissions: defaultPerms }));
  };

  const togglePermission = (perm: string) => {
    setFormData(prev => {
      const perms = (prev.permissions || []).includes(perm)
        ? prev.permissions.filter(p => p !== perm)
        : [...(prev.permissions || []), perm];
      return { ...prev, permissions: perms };
    });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Shield className="text-blue-600" size={24} />
            Manage Staff
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Manage your team and their access
          </p>
        </div>
        <button 
          onClick={() => { setEditingStaff(null); setShowModal(true); }}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group relative overflow-hidden"
        >
          <UserPlus size={16} className="group-hover:rotate-12 transition-transform" />
          Add New Staff
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl w-fit">
        <button 
          onClick={() => setActiveTab('users')}
          className={`px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Staff List
        </button>
        <button 
          onClick={() => setActiveTab('history')}
          className={`px-6 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${activeTab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Login History
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="text-blue-600 animate-spin" size={40} />
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Connecting...</p>
        </div>
      ) : activeTab === 'users' ? (
        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-gray-100">
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Staff Name</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Role</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Phone & Email</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Status</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {staffList.map((staff) => (
                  <tr key={staff.id} className="hover:bg-slate-50/30 transition-colors group">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${staff.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                          <Users size={20} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900">{staff.full_name || 'No Name Set'}</span>
                          <span className="text-[10px] font-medium text-slate-400 italic">@{staff.username}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[9px] font-bold uppercase tracking-widest flex items-center gap-1.5 w-fit">
                        <Shield size={10} />
                        {staff.role}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      <div className="flex flex-col gap-1">
                        {staff.email && (
                          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                            <Mail size={12} className="text-slate-400" />
                            {staff.email}
                          </div>
                        )}
                        {staff.phone && (
                          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                            <Phone size={12} className="text-slate-400" />
                            {staff.phone}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <div className="flex justify-center">
                        <div className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${staff.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                          <div className={`w-1 h-1 rounded-full ${staff.is_active ? 'bg-emerald-600 animate-pulse' : 'bg-rose-600'}`} />
                          {staff.is_active ? 'Active' : 'Blocked'}
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-5 text-right relative">
                      <button 
                        onClick={() => setActiveMenu(activeMenu === staff.id ? null : staff.id)}
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all"
                      >
                        <MoreVertical size={18} />
                      </button>

                      {activeMenu === staff.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                          <div className="absolute right-8 top-14 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200">
                            <button 
                              onClick={() => {
                                setEditingStaff(staff);
                                setFormData({
                                  username: staff.username,
                                  password: '',
                                  full_name: staff.full_name,
                                  role: staff.role,
                                  email: staff.email || '',
                                  phone: staff.phone || '',
                                  experience_years: '',
                                  specialization: '',
                                  permissions: staff.permissions || []
                                });
                                setShowModal(true);
                                setActiveMenu(null);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors"
                            >
                              <Edit2 size={14} />
                              Edit Details
                            </button>
                            <button 
                              onClick={() => {
                                toggleStatus(staff);
                                setActiveMenu(null);
                              }}
                              className={`w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest flex items-center gap-3 transition-colors ${staff.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              {staff.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                              {staff.is_active ? 'Block Access' : 'Unblock Access'}
                            </button>
                            <div className="my-1 border-t border-slate-50" />
                            <button 
                              onClick={() => {
                                handleDelete(staff);
                                setActiveMenu(null);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                            >
                              <Trash2 size={14} />
                              Remove Staff
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-100">
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Time</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">IP Address</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {history.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-8 py-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-slate-900">{log.staff?.full_name || log.staff?.username}</span>
                      <span className="text-[10px] font-medium text-slate-400">@{log.staff?.username}</span>
                    </div>
                  </td>
                  <td className="px-8 py-4 text-xs font-medium text-slate-600">
                    {format(new Date(log.login_at), 'MMM d, yyyy • HH:mm')}
                  </td>
                  <td className="px-8 py-4 text-xs font-mono text-slate-500">{log.ip_address}</td>
                  <td className="px-8 py-4 text-[10px] text-slate-400 truncate max-w-[200px]" title={log.user_agent}>
                    {log.user_agent}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-gray-100 flex flex-col h-full max-h-[85vh] animate-in zoom-in-95 duration-300 overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-50 bg-slate-900 shrink-0">
              <h2 className="text-xl font-semibold text-white tracking-tight italic uppercase">
                {editingStaff ? 'Edit Staff Details' : 'Add New Staff'}
              </h2>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar min-h-0 bg-white relative" data-lenis-prevent>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Username *</label>
                    <input 
                      required 
                      disabled={!!editingStaff}
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all disabled:opacity-50"
                      placeholder="unique_username" 
                      value={formData.username} 
                      onChange={e => setFormData({ ...formData, username: e.target.value })} 
                    />
                  </div>
                  {!editingStaff && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Password *</label>
                      <input 
                        required 
                        type="password"
                        className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                        placeholder="••••••••" 
                        value={formData.password} 
                        onChange={e => setFormData({ ...formData, password: e.target.value })} 
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Full Name</label>
                    <input 
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                      placeholder="John Doe" 
                      value={formData.full_name} 
                      onChange={e => setFormData({ ...formData, full_name: e.target.value })} 
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Email</label>
                      <input 
                        type="email"
                        className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                        placeholder="admin@example.com" 
                        value={formData.email} 
                        onChange={e => setFormData({ ...formData, email: e.target.value })} 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Phone</label>
                      <input 
                        type="tel"
                        className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                        placeholder="+91..." 
                        value={formData.phone} 
                        onChange={e => setFormData({ ...formData, phone: e.target.value })} 
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Role *</label>
                    <select 
                      className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 font-bold outline-none"
                      value={formData.role} 
                      onChange={e => handleRoleChange(e.target.value as Staff['role'])}
                    >
                      <option value="Admin">Admin</option>
                      <option value="Coach">Coach</option>
                      <option value="Sales Person">Sales Person</option>
                    </select>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Page Access</label>
                    <div className="grid grid-cols-2 gap-2 p-4 bg-slate-50 rounded-[2rem] border border-slate-100">
                      {MODULES.map(module => (
                        <button
                          key={module}
                          type="button"
                          onClick={() => togglePermission(module)}
                          className={`px-3 py-2 rounded-xl text-[9px] font-bold uppercase tracking-widest border transition-all flex items-center justify-between ${
                            formData.permissions.includes(module)
                              ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
                              : 'bg-white border-slate-200 text-slate-400 hover:border-blue-200'
                          }`}
                        >
                          {module}
                          {formData.permissions.includes(module) ? <Shield size={10} fill="currentColor" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-200" />}
                        </button>
                      ))}
                    </div>
                    <p className="text-[9px] text-slate-400 font-medium italic ml-2">* Permissions are pre-filled based on role, but can be customized here.</p>
                  </div>

                  {formData.role === 'Coach' && (
                    <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-300">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Experience (Years)</label>
                        <input 
                          type="number"
                          className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                          placeholder="e.g. 5" 
                          value={formData.experience_years} 
                          onChange={e => setFormData({ ...formData, experience_years: e.target.value })} 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Specialization</label>
                        <input 
                          className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold transition-all"
                          placeholder="e.g. Openings" 
                          value={formData.specialization} 
                          onChange={e => setFormData({ ...formData, specialization: e.target.value })} 
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-8 border-t border-slate-50 flex gap-3 shrink-0">
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)}
                  className="w-1/3 py-4 bg-white border border-slate-200 text-slate-900 font-bold text-[10px] uppercase tracking-widest rounded-2xl hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-4 bg-slate-900 text-white font-bold text-[10px] uppercase tracking-widest rounded-2xl hover:bg-slate-800 shadow-xl shadow-slate-900/10 transition-all"
                >
                  {editingStaff ? 'Update Staff' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffManagementPage;
