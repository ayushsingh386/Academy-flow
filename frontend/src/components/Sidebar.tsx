import React, { memo, useCallback, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, BookOpen, X,
  PlusSquare, ChevronLeft, ChevronRight,
  Layers, IndianRupee, Crown, Send, PieChart, CheckCircle2, AlertTriangle,
  UserCheck, Magnet, ShieldCheck, LogOut, PlayCircle, Users, PenTool, Zap, Brain
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/dashboard',          icon: LayoutDashboard, label: 'Dashboard',      section: 'overview' },
  
  // CRM & Growth
  { to: '/leads',              icon: Magnet,          label: 'Leads',           section: 'crm' },
  { to: '/demos',              icon: PlayCircle,      label: 'Demo Management', section: 'crm' },
  { to: '/automation',         icon: Zap,             label: 'Automation',     section: 'crm' },
  { to: '/communications',     icon: Send,            label: 'Messages',       section: 'crm' },
  
  // School Operations
  { to: '/students',           icon: Users,           label: 'Students',        section: 'operations' },
  { to: '/batches',            icon: Layers,          label: 'Batches',         section: 'operations' },
  { to: '/attendance-monthly', icon: CheckCircle2,    label: 'Attendance',     section: 'operations' },
  { to: '/assignments',        icon: PenTool,         label: 'Homework',       section: 'operations' },
  
  // Team
  { to: '/coaches',            icon: UserCheck,       label: 'Coaches',              section: 'team' },
  { to: '/coach-intelligence', icon: Brain,           label: 'Coach Intelligence',   section: 'team' },
  { to: '/settings?tab=users', icon: ShieldCheck,     label: 'Staff Members',        section: 'team' },
  
  // Accounts
  { to: '/payments',           icon: IndianRupee,     label: 'Fees & Payments', section: 'finance' },
  { to: '/settings?tab=billing', icon: Crown,           label: 'Academy Plan',   section: 'finance' },
  
  // Resources & Admin
  { to: '/syllabus',           icon: BookOpen,        label: 'Syllabus',       section: 'admin' },
  { to: '/reports',            icon: PieChart,        label: 'Reports',        section: 'admin' },
  { to: '/emergency-log',      icon: AlertTriangle,   label: 'Emergency Logs', section: 'admin' },
  { to: '/extra-sessions',     icon: PlusSquare,      label: 'Extra Sessions',  section: 'admin' },
] as const;


interface SidebarProps {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ open, onClose, collapsed, onToggleCollapse }) => {
  const { signOut, role, permissions, user, academy } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Close sidebar on route change (mobile)
  useEffect(() => { onClose(); }, [location.pathname, onClose]);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSignOut = useCallback(() => { signOut(); navigate('/login'); }, [signOut, navigate]);

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center rounded-xl transition-all group relative ${
      collapsed ? 'justify-center p-3' : 'px-3 py-2.5 gap-3'
    } ${
      isActive
        ? 'bg-primary text-white shadow-md shadow-primary/20'
        : 'text-gray-500 hover:bg-primary/10 hover:text-primary'
    }`;

  const academyName = academy?.academy_name || academy?.name || 'CRM Platform';
  const academyInitial = academyName.charAt(0).toUpperCase();

  const renderSection = (label: string, items: readonly typeof NAV_ITEMS[number][]) => (
    <div className="pt-3 mt-2 border-t border-gray-100 first:pt-0 first:mt-0 first:border-0">
      {!collapsed && (
        <p className="px-3 text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">{label}</p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={getNavLinkClass}
            title={collapsed ? item.label : undefined}
            aria-current={location.pathname === item.to ? "page" : undefined}
          >
            <item.icon className="shrink-0" size={collapsed ? 19 : 17} />
            {!collapsed && (
              <span className="text-sm font-semibold truncate">{item.label}</span>
            )}
            {/* Tooltip on collapsed */}
            {collapsed && (
              <span className="
                absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-bold
                rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100
                pointer-events-none transition-opacity duration-150 z-[200]
                shadow-xl
              ">
                {item.label}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </div>
  );

  const filterItems = (items: readonly typeof NAV_ITEMS[number][]) => {
    if (role === 'Owner') return items;

    // Use custom permissions if available
    if (permissions && permissions.length > 0) {
      return items.filter(item => {
        // Map "Staff Members" label to "Staff" permission
        const permKey = item.label === 'Staff Members' ? 'Staff' : item.label;
        return permissions.includes(permKey);
      });
    }
    
    // Fallback to legacy role-based logic if no specific permissions set
    if (role === 'Admin') {
      const allowed = ['Performance', 'Fees & Payments', 'Mark Attendance', 'Students', 'Batches', 'Coaches', 'Extra Sessions', 'Messages', 'Homework', 'Syllabus', 'Dashboard', 'Settings'];
      return items.filter(i => allowed.includes(i.label));
    }
    
    if (role === 'Coach') {
      const allowed = ['Students', 'Batches', 'Mark Attendance', 'Syllabus', 'Homework', 'Extra Sessions', 'Dashboard', 'Settings', 'Coach Intelligence'];
      return items.filter(i => allowed.includes(i.label));
    }
    
    if (role === 'Sales Person') {
      const allowed = ['Leads', 'Demo Management', 'Batches', 'Coaches', 'Dashboard', 'Settings'];
      return items.filter(i => allowed.includes(i.label));
    }
    
    return []; // No access by default
  };


  const overview   = filterItems(NAV_ITEMS.filter(i => i.section === 'overview'));
  const crm        = filterItems(NAV_ITEMS.filter(i => i.section === 'crm'));
  const operations = filterItems(NAV_ITEMS.filter(i => i.section === 'operations'));
  const team       = filterItems(NAV_ITEMS.filter(i => i.section === 'team'));
  const finance    = filterItems(NAV_ITEMS.filter(i => i.section === 'finance'));
  const admin      = filterItems(NAV_ITEMS.filter(i => i.section === 'admin'));

  return (
    <>
      {/* Backdrop — mobile only */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 bg-white border-r border-gray-100 flex flex-col
          shadow-[4px_0_24px_rgba(0,0,0,0.06)]
          transform transition-all duration-300 ease-out
          md:sticky md:top-0 md:h-screen md:translate-x-0 md:flex md:shadow-none
          ${open ? 'translate-x-0' : '-translate-x-full'}
          ${collapsed ? 'w-[72px]' : 'w-64 md:w-56'}
        `}
      >
        {/* Header */}
        <div className={`flex items-center border-b border-gray-100 shrink-0 ${collapsed ? 'flex-col gap-2 py-4 px-0' : 'justify-between p-4'}`}>
          {/* Logo */}
          <div className={`flex items-center gap-2.5 ${collapsed ? 'flex-col' : ''}`}>
            <div className="w-9 h-9 rounded-xl overflow-hidden shadow-md shadow-primary/20 shrink-0 bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center">
              {academy?.logo_url ? (
                <img
                  src={academy.logo_url}
                  alt="Academy logo"
                  className="w-full h-full object-cover"
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <span className="text-white font-bold text-base">{academyInitial}</span>
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-gray-900 tracking-tight leading-tight truncate max-w-[130px]">{academyName}</h1>
                <p className="text-[9px] uppercase font-bold text-secondary tracking-widest mt-0.5">Management Portal</p>
              </div>
            )}
          </div>

          {/* Mobile close / Desktop collapse toggle */}
          <button
            onClick={collapsed ? onToggleCollapse : onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors md:hidden"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Desktop toggle chevron */}
        <button
          onClick={onToggleCollapse}
          className={`
            hidden md:flex items-center justify-center
            w-6 h-6 rounded-full bg-white border border-gray-200 shadow-sm
            text-gray-400 hover:text-primary hover:border-primary/30
            transition-all absolute -right-3 top-[72px] z-10
          `}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>

        {/* Navigation */}
        <nav 
          data-lenis-prevent
          className={`flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pb-4 ${collapsed ? 'px-2 pt-2' : 'px-3 pt-1'}`}
        >
          {overview.length > 0 && renderSection('Overview', overview)}
          {crm.length > 0 && renderSection('Growth', crm)}
          {operations.length > 0 && renderSection('School Operations', operations)}
          {team.length > 0 && renderSection('Team', team)}
          {finance.length > 0 && renderSection('Finance', finance)}
          {admin.length > 0 && renderSection('Resources & Admin', admin)}
        </nav>

        {/* User card */}
        <div className={`shrink-0 border-t border-gray-100 ${collapsed ? 'p-2' : 'p-3'}`}>
          {collapsed ? (
            /* Icon-only user footer */
            <div className="flex flex-col items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-sm uppercase shadow-sm">
                {user?.email?.charAt(0) || 'A'}
              </div>
              <button
                onClick={handleSignOut}
                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all w-full flex items-center justify-center"
                title="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            /* Full user card */
            <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100 relative overflow-hidden group">
              <div className="absolute -top-8 -right-8 w-20 h-20 bg-primary/10 rounded-full blur-xl opacity-0 group-hover:opacity-40 transition-opacity pointer-events-none" />
              <div className="flex items-center gap-2.5 relative">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-sm overflow-hidden shadow-sm uppercase shrink-0">
                  {user?.email?.charAt(0) || 'A'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{user?.email?.split('@')[0] || 'User'}</p>
                  <p className="text-[9px] font-bold text-secondary uppercase tracking-wider">{role || 'Staff'}</p>
                </div>
              </div>
              <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex gap-1.5">
                <button
                  onClick={handleSignOut}
                  className="flex-1 flex items-center justify-center px-2 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all"
                >
                  <LogOut size={13} className="mr-1.5" /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default memo(Sidebar);
