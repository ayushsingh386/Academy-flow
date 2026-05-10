import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  User as UserIcon, 
  Shield, 
  MoreVertical, 
  Key, 
  LogOut, 
  Loader2,
  Trash2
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
    } finally {
      // updatingId removed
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
    } finally {
      // updatingId removed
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
    } finally {
      // updatingId removed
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
    } finally {
      // updatingId removed
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.academy_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-sm font-bold text-slate-900 tracking-tight">User Management</h1>
        <p className="text-[11px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Global user directory and access control</p>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Search users by email or academy..."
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

      {/* Responsive Users List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-visible">
        {/* Desktop View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">User</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Academy</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Role</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest">Last Login</th>
                <th className="px-6 py-4 text-[11px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-500" />
                    <p className="text-xs font-bold uppercase tracking-widest">Syncing Users...</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    No users found matching your search.
                  </td>
                </tr>
              ) : filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shadow-sm">
                        <UserIcon size={18} />
                      </div>
                      <div className="text-sm font-bold text-slate-900">{user.email}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    {user.academy_name || 'System Admin'}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider ${
                      user.role === 'Admin' 
                        ? 'bg-blue-50 text-blue-700 border-blue-100' 
                        : 'bg-slate-50 text-slate-700 border-slate-100'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500">
                    {user.last_login ? new Date(user.last_login).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-6 py-4 text-right relative">
                    <div className="flex items-center justify-end">
                      <button 
                        onClick={() => setOpenDropdown(openDropdown === user.id ? null : user.id)}
                        className={`p-2 rounded-lg transition-all ${openDropdown === user.id ? 'bg-slate-100 text-slate-900 shadow-inner' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>

                      {openDropdown === user.id && (
                        <div className="absolute right-6 top-12 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-[100] py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                          <button 
                            onClick={() => handleResetPassword(user.id)}
                            className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors uppercase tracking-wider"
                          >
                            <Key size={14} /> Reset Password
                          </button>
                          
                          <button 
                            onClick={() => handleForceLogout(user.id)}
                            className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-amber-600 transition-colors uppercase tracking-wider"
                          >
                            <LogOut size={14} /> Force Logout
                          </button>

                          <div className="h-[1px] bg-slate-50 my-1" />
                          
                          <button 
                            onClick={() => handleUpdateRole(user.id, user.role === 'Admin' ? 'Sales' : 'Admin')}
                            className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors uppercase tracking-wider"
                          >
                            <Shield size={14} /> Change Role
                          </button>

                          <div className="h-[1px] bg-slate-50 my-1" />
                          
                          <button 
                            onClick={() => handleDeleteUser(user.id)}
                            className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors uppercase tracking-wider"
                          >
                            <Trash2 size={14} /> Delete User
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="px-6 py-12 text-center text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-500" />
              <p className="text-xs font-bold uppercase tracking-widest">Syncing Users...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-12 text-center text-slate-400">
              No users found matching your search.
            </div>
          ) : (
            filteredUsers.map((user) => (
              <div key={user.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
                      <UserIcon size={18} />
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate max-w-[180px]">{user.email}</div>
                  </div>
                  <div className="relative">
                    <button 
                      onClick={() => setOpenDropdown(openDropdown === user.id ? null : user.id)}
                      className={`p-2 rounded-lg transition-all ${openDropdown === user.id ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:bg-slate-50'}`}
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>
                    {openDropdown === user.id && (
                      <div className="absolute right-0 top-10 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-[100] py-1.5 overflow-hidden">
                        <button 
                          onClick={() => handleResetPassword(user.id)}
                          className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                          <Key size={14} /> Reset Password
                        </button>
                        <button 
                          onClick={() => handleDeleteUser(user.id)}
                          className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold">
                  <div className="text-slate-400 uppercase tracking-wider">{user.academy_name || 'System Admin'}</div>
                  <span className={`px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                    user.role === 'Admin' 
                      ? 'bg-blue-50 text-blue-700 border-blue-100' 
                      : 'bg-slate-50 text-slate-700 border-slate-100'
                  }`}>
                    {user.role}
                  </span>
                </div>

                <div className="text-[10px] text-slate-400 pt-1">
                  Last Login: {user.last_login ? new Date(user.last_login).toLocaleString() : 'Never'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Users;
