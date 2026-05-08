import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  School, 
  Users, 
  CreditCard, 
  MessageSquare, 
  History, 
  Settings, 
  LogOut,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const SuperAdminLayout: React.FC = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { icon: LayoutDashboard, label: 'Global Dashboard', path: '/super-admin' },
    { icon: School, label: 'Academy Management', path: '/super-admin/academies' },
    { icon: Users, label: 'User Management', path: '/super-admin/users' },
    { icon: CreditCard, label: 'Billing & Subscriptions', path: '/super-admin/billing' },
    { icon: MessageSquare, label: 'Broadcasts', path: '/super-admin/broadcasts' },
    { icon: History, label: 'Audit Logs', path: '/super-admin/logs' },
    { icon: Settings, label: 'Platform Settings', path: '/super-admin/settings' },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 flex flex-col shadow-sm sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">Super Admin</p>
              <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Platform Control</p>
            </div>
          </div>
        </div>

        <nav 
          data-lenis-prevent
          className="flex-1 overflow-y-auto p-4 space-y-1 scrollbar-hide"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/super-admin'}
              className={({ isActive }) => `
                flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group
                ${isActive 
                  ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100' 
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}
              `}
            >
              <div className="flex items-center gap-3">
                <item.icon className={`w-5 h-5 ${item.path === '/super-admin' ? 'group-hover:scale-110 transition-transform' : ''}`} />
                <span className="font-medium text-sm">{item.label}</span>
              </div>
              <ChevronRight className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity`} />
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium text-sm">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative">
        <div className="max-w-7xl mx-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default SuperAdminLayout;
