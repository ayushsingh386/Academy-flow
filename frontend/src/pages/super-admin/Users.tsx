import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  User as UserIcon, 
  MoreVertical, 
  Key, 
  LogOut, 
  Trash2,
  Shield,
  Clock,
  ShieldAlert
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

interface User {
  id: string;
  email: string;
  role: string;
  academy_name?: string;
  last_login?: string;
  status?: string;
}

const Users: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const data = await fetchWithAuth('/superadmin/users');
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (userId: string) => {
    if (!window.confirm('Send password reset email to this user?')) return;
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/user/${userId}/reset-password`, {
        method: 'POST'
      });
      toast('Password reset email sent', 'success');
    } catch {
      toast('Failed to send reset email', 'error');
    }
  };

  const handleForceLogout = async (userId: string) => {
    if (!window.confirm('Force logout this user from all sessions?')) return;
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/user/${userId}/logout`, {
        method: 'POST'
      });
      toast('User has been logged out', 'success');
    } catch {
      toast('Failed to force logout', 'error');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('CRITICAL: This will permanently delete the user from the platform. This cannot be undone. Proceed?')) return;
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/user/${userId}`, {
        method: 'DELETE'
      });
      toast('User permanently deleted', 'success');
      await loadUsers();
    } catch (err) {
      console.error('Delete failed:', err);
      toast('Failed to delete user', 'error');
    }
  };

  const handleUpdateRole = async (userId: string, role: string) => {
    setOpenDropdown(null);
    try {
      await fetchWithAuth(`/superadmin/user/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role })
      });
      toast(`User role updated to ${role}`, 'success');
      await loadUsers();
    } catch {
      toast('Failed to update role', 'error');
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.academy_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-8 pb-32">
      {/* Header section remains similar but polished */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <ShieldAlert className="w-8 h-8 text-indigo-600" />
            User Directory
          </h1>
          <p className="text-slate-500 font-medium mt-1">Manage global access and platform permissions</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Users</span>
              <span className="text-lg font-black text-slate-900">{users.length}</span>
            </div>
            <div className="w-[1px] h-8 bg-slate-100 mx-2" />
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admins</span>
              <span className="text-lg font-black text-indigo-600">{users.filter(u => u.role === 'Admin' || u.role === 'super_admin').length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 group-focus-within:text-indigo-600 transition-colors" />
          <input
            type="text"
            placeholder="Search by email, academy name..."
            className="w-full pl-12 pr-4 py-3.5 bg-white border border-slate-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all text-sm font-medium shadow-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button className="flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-slate-600 bg-white rounded-2xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all shadow-sm">
          <Filter className="w-4 h-4" />
          Advanced Filter
        </button>
      </div>

      {/* Users List (Row Layout) */}
      <div className="flex flex-col gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-3xl border border-slate-100 shadow-sm animate-pulse flex items-center gap-6 px-6">
              <div className="w-12 h-12 rounded-xl bg-slate-50 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="w-48 h-4 bg-slate-50 rounded" />
                <div className="w-32 h-3 bg-slate-50 rounded" />
              </div>
            </div>
          ))
        ) : filteredUsers.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-3xl border border-slate-100">
            <UserIcon className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <h3 className="text-sm font-bold text-slate-900">No Users Found</h3>
            <p className="text-xs text-slate-500 mt-1">Adjust your search parameters</p>
          </div>
        ) : (
          filteredUsers.map((user) => (
            <div key={user.id} className="group bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 relative flex flex-col md:flex-row md:items-center gap-6">
              {/* User Identity */}
              <div className="flex items-center gap-4 shrink-0 w-full md:w-auto">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors duration-300">
                  <UserIcon size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate tracking-tight">{user.email}</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{user.academy_name || 'System Level'}</p>
                </div>
              </div>

              {/* User Metadata Row */}
              <div className="flex-1 grid grid-cols-2 md:flex md:items-center gap-4 md:gap-12">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Global Role</p>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider ${
                    user.role === 'Admin' || user.role === 'super_admin' || user.role === 'Owner'
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-100' 
                      : 'bg-slate-50 text-slate-700 border-slate-100'
                  }`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${user.role === 'Admin' || user.role === 'super_admin' ? 'bg-indigo-500' : 'bg-slate-400'}`} />
                    {user.role}
                  </span>
                </div>

                <div className="space-y-1 hidden sm:block">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Last Login</p>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Clock size={12} className="text-slate-400" />
                    <span>{user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}</span>
                  </div>
                </div>

                <div className="space-y-1 hidden lg:block">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Account ID</p>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                    <span className="truncate max-w-[80px]">{user.id}</span>
                  </div>
                </div>
              </div>

              {/* Actions Dropdown */}
              <div className="absolute top-4 right-4 md:static">
                <div className="relative">
                  <button 
                    onClick={() => setOpenDropdown(openDropdown === user.id ? null : user.id)}
                    className={`p-2.5 rounded-xl transition-all ${openDropdown === user.id ? 'bg-slate-100 text-slate-900 shadow-inner' : 'text-slate-400 hover:bg-slate-50 border border-transparent hover:border-slate-200'}`}
                  >
                    <MoreVertical size={20} />
                  </button>

                  {openDropdown === user.id && (
                    <div className="absolute right-0 top-12 w-56 bg-white rounded-2xl shadow-2xl border border-slate-200 z-[100] py-2 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200 ring-4 ring-black/5">
                      <div className="px-4 py-2 border-b border-slate-50 mb-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">User Controls</p>
                      </div>
                      
                      <button 
                        onClick={() => handleResetPassword(user.id)}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all"
                      >
                        <Key size={16} className="text-slate-400" /> Reset Password
                      </button>

                      <button 
                        onClick={() => handleForceLogout(user.id)}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all"
                      >
                        <LogOut size={16} className="text-slate-400" /> Force Logout
                      </button>

                      <button 
                        onClick={() => handleUpdateRole(user.id, user.role === 'Admin' ? 'User' : 'Admin')}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 transition-all"
                      >
                        <Shield size={16} className="text-indigo-400" /> 
                        {user.role === 'Admin' ? 'Demote to User' : 'Promote to Admin'}
                      </button>

                      <div className="h-[1px] bg-slate-50 my-1" />
                      
                      <button 
                        onClick={() => handleDeleteUser(user.id)}
                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-50 transition-all"
                      >
                        <Trash2 size={16} className="text-red-400" /> Delete User
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Users;
