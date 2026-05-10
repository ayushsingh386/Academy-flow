import React, { useState, useCallback, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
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
  ChevronRight,
  ChevronLeft,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const COLLAPSED_KEY = 'super_admin_sidebar_collapsed';

const SuperAdminLayout: React.FC = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === 'true'; } catch { return false; }
  });

  const toggleCollapse = useCallback(() => {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(COLLAPSED_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/super-admin' },
    { icon: School, label: 'Academies', path: '/super-admin/academies' },
    { icon: Users, label: 'Users', path: '/super-admin/users' },
    { icon: CreditCard, label: 'Billing', path: '/super-admin/billing' },
    { icon: MessageSquare, label: 'Broadcasts', path: '/super-admin/broadcasts' },
    { icon: History, label: 'Logs', path: '/super-admin/logs' },
    { icon: Settings, label: 'Settings', path: '/super-admin/settings' },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  // Close mobile sidebar on navigation
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-200 flex flex-col shadow-xl lg:shadow-sm
        transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        ${collapsed ? 'w-20' : 'w-72'}
      `}>
        {/* Header */}
        <div className={`p-5 border-b border-slate-100 flex items-center justify-between overflow-hidden ${collapsed ? 'px-0 justify-center' : ''}`}>
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
              <ShieldCheck size={18} />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 leading-tight truncate">Super Admin</p>
                <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Platform Control</p>
              </div>
            )}
          </div>
          <button 
            className="lg:hidden p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {/* Desktop Collapse Toggle */}
        <button
          onClick={toggleCollapse}
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-white border border-slate-200 rounded-full items-center justify-center text-slate-400 hover:text-indigo-600 hover:border-indigo-200 shadow-sm transition-all z-10"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        <nav 
          data-lenis-prevent
          className={`flex-1 overflow-y-auto custom-scrollbar p-4 space-y-1 ${collapsed ? 'px-2' : ''}`}
        >
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/super-admin'}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) => `
                flex items-center rounded-xl transition-all duration-200 group relative
                ${collapsed ? 'justify-center p-3' : 'px-4 py-3 justify-between'}
                ${isActive 
                  ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100' 
                  : 'text-slate-600 border border-transparent hover:bg-slate-50 hover:text-slate-900'}
              `}
            >
              <div className={`flex items-center ${collapsed ? '' : 'gap-3'}`}>
                <item.icon className={`w-5 h-5 shrink-0 ${item.path === '/super-admin' ? 'group-hover:scale-110 transition-transform' : ''}`} />
                {!collapsed && <span className="font-semibold text-sm truncate">{item.label}</span>}
              </div>
              {!collapsed && <ChevronRight className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity`} />}
              
              {/* Tooltip on collapsed */}
              {collapsed && (
                <span className="absolute left-full ml-4 px-2.5 py-1.5 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 translate-x-2 group-hover:translate-x-0 z-[100] shadow-xl">
                  {item.label}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className={`p-4 border-t border-slate-100 ${collapsed ? 'px-2' : ''}`}>
          <button
            onClick={handleLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`flex items-center gap-3 w-full rounded-xl transition-all duration-200 text-slate-600 hover:text-red-600 hover:bg-red-50 ${collapsed ? 'justify-center p-3' : 'px-4 py-3'}`}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span className="font-semibold text-sm">Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
            >
              <Menu size={22} />
            </button>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">Super Admin</h2>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold">
            SA
          </div>
        </header>

        <main className="flex-1 relative pb-24 lg:pb-0">
          <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 flex items-stretch shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe">
          {navItems.slice(0, 5).map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/super-admin' && location.pathname.startsWith(item.path));
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5 transition-all relative ${
                  isActive ? 'text-indigo-600' : 'text-slate-400'
                }`}
              >
                <item.icon size={20} />
                <span className="text-[9px] font-bold uppercase tracking-wide truncate max-w-[60px]">{item.label.split(' ')[0]}</span>
                {isActive && (
                  <span className="absolute bottom-0 w-8 h-0.5 bg-indigo-600 rounded-t-full" />
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

export default SuperAdminLayout;
