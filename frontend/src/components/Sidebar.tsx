import React, { memo, useCallback, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, BookOpen, X,
  PlusSquare, ChevronLeft, ChevronRight,
  Layers, IndianRupee, Crown, Send, PieChart, CheckCircle2, AlertTriangle,
  UserCheck, Magnet, ShieldCheck, LogOut, PlayCircle, Users, PenTool,
  Calendar, Building2
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/dashboard',          icon: LayoutDashboard, label: 'Dashboard',      section: 'overview' },
  
  // CRM & Growth
  { to: '/leads',              icon: Magnet,          label: 'Leads',           section: 'crm' },
  { to: '/demos',              icon: PlayCircle,      label: 'Demo Management', section: 'crm' },

  { to: '/communications',     icon: Send,            label: 'Messages',       section: 'crm' },
  
  // School Operations
  { to: '/students',           icon: Users,           label: 'Students',        section: 'operations' },
  { to: '/batches',            icon: Layers,          label: 'Batches',         section: 'operations' },
  { to: '/attendance-monthly', icon: CheckCircle2,    label: 'Attendance',     section: 'operations' },
  { to: '/assignments',        icon: PenTool,         label: 'Homework',       section: 'operations' },
  
  // Team & Management
  { to: '/coaches',            icon: UserCheck,       label: 'Coaches',              section: 'team' },
  { to: '/availability',       icon: Calendar,        label: 'Availability',         section: 'team' },
  { to: '/settings?tab=users', icon: ShieldCheck,     label: 'Staff Members',        section: 'team' },
  
  // Accounts
  { to: '/payments',           icon: IndianRupee,     label: 'Fees & Payments', section: 'finance' },
  { to: '/admin/fee-reminders', icon: Send,            label: 'Fee Reminders',   section: 'finance' },
  { to: '/settings?tab=billing', icon: Crown,           label: 'Academy Plan',   section: 'finance' },
  
  // Resources & Admin
  { to: '/branches',           icon: Building2,       label: 'Branches',       section: 'admin' },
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
    `flex items-center rounded-lg transition-all group relative ${
      collapsed ? 'justify-center p-2' : 'px-2.5 py-1.5 gap-2.5'
    } ${
      isActive
        ? 'bg-primary text-white shadow-sm shadow-primary/20'
        : 'text-gray-500 hover:bg-primary/10 hover:text-primary'
    }`;

  const academyName = academy?.academy_name || academy?.name || 'CRM Platform';
  const academyInitial = academyName.charAt(0).toUpperCase();

  const renderSection = (label: string, items: readonly typeof NAV_ITEMS[number][]) => (
    <div className="pt-2 mt-1.5 border-t border-gray-100 first:pt-0 first:mt-0 first:border-0">
      {!collapsed && (
        <p className="px-2.5 text-[8px] font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</p>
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
            <item.icon className="shrink-0" size={collapsed ? 16 : 14} strokeWidth={2.5} />
            {!collapsed && (
              <span className="text-xs font-semibold truncate">{item.label}</span>
            )}
            {/* Tooltip on collapsed */}
            {collapsed && (
              <span className="
                absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold
                rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100
                pointer-events-none transition-opacity duration-150 z-[200]
                shadow-lg
              ">
                {item.label}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </div>
  );

  const shouldShow = (item: typeof NAV_ITEMS[number]) => {
    if (role === 'super_admin') return true;
    
    // Explicitly hide Availability from Owners and Admins (it's for self-management by Coaches)
    if ((role === 'Owner' || role === 'Admin') && item.label === 'Availability') return false;

    if (role === 'Owner' || role === 'Admin') return true;
    
    // Explicitly hide Dashboard from Coaches
    if (role === 'Coach' && item.label === 'Dashboard') return false;
    
    // Explicitly show Availability to Coaches
    if (role === 'Coach' && item.label === 'Availability') return true;

    const hasBasePermission = permissions.includes(item.label);
    const hasGranularPermission = permissions.some(p => p.startsWith(`${item.label}:`));
    const hasWildcard = permissions.includes('*');
    return hasBasePermission || hasGranularPermission || hasWildcard;
  };

  const overview = NAV_ITEMS.filter(item => item.section === 'overview' && shouldShow(item));
  const crm = NAV_ITEMS.filter(item => item.section === 'crm' && shouldShow(item));
  const operations = NAV_ITEMS.filter(item => item.section === 'operations' && shouldShow(item));
  const team = NAV_ITEMS.filter(item => item.section === 'team' && shouldShow(item));
  const admin = NAV_ITEMS.filter(item => item.section === 'admin' && shouldShow(item));
  const finance = NAV_ITEMS.filter(item => item.section === 'finance' && shouldShow(item));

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
          ${collapsed ? 'w-[64px]' : 'w-56 md:w-52'}
        `}
      >
        {/* Header */}
        <div className={`flex items-center border-b border-gray-100 shrink-0 ${collapsed ? 'flex-col gap-1.5 py-3 px-0' : 'justify-between p-3'}`}>
          {/* Logo */}
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
            <div className="w-7 h-7 rounded-lg overflow-hidden shadow-sm shadow-primary/20 shrink-0 bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center">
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
                <span className="text-white font-bold text-xs">{academyInitial}</span>
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-xs font-bold text-gray-900 tracking-tight leading-tight truncate max-w-[120px]">{academyName}</h1>
                <p className="text-[8px] uppercase font-bold text-secondary tracking-widest mt-0.5">Management</p>
              </div>
            )}
          </div>

          {/* Mobile close / Desktop collapse toggle */}
          <button
            onClick={collapsed ? onToggleCollapse : onClose}
            className="p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors md:hidden"
            aria-label="Close sidebar"
          >
            <X size={14} />
          </button>
        </div>

        {/* Desktop toggle chevron */}
        <button
          onClick={onToggleCollapse}
          className={`
            hidden md:flex items-center justify-center
            w-5 h-5 rounded-full bg-white border border-gray-200 shadow-sm
            text-gray-400 hover:text-primary hover:border-primary/30
            transition-all absolute -right-2.5 top-[60px] z-10
          `}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={10} /> : <ChevronLeft size={10} />}
        </button>

        {/* Navigation */}
        <nav 
          data-lenis-prevent
          className={`flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pb-3 ${collapsed ? 'px-1.5 pt-1.5' : 'px-2.5 pt-1'}`}
        >
          {overview.length > 0 && renderSection('Overview', overview)}
          {crm.length > 0 && renderSection('Growth', crm)}
          {operations.length > 0 && renderSection('School Operations', operations)}
          {team.length > 0 && renderSection('Staff & Team', team)}
          {finance.length > 0 && renderSection('Finance', finance)}
          {admin.length > 0 && renderSection('Resources & Admin', admin)}
        </nav>

        {/* User card */}
        <div className={`shrink-0 border-t border-gray-100 ${collapsed ? 'p-1.5' : 'p-2.5'}`}>
          {collapsed ? (
            /* Icon-only user footer */
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-xs uppercase shadow-sm">
                {user?.email?.charAt(0) || 'A'}
              </div>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all w-full flex items-center justify-center"
                title="Sign Out"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            /* Full user card */
            <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 relative overflow-hidden group">
              <div className="absolute -top-6 -right-6 w-16 h-16 bg-primary/10 rounded-full blur-xl opacity-0 group-hover:opacity-40 transition-opacity pointer-events-none" />
              <div className="flex items-center gap-2 relative">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-xs overflow-hidden shadow-sm uppercase shrink-0">
                  {user?.email?.charAt(0) || 'A'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-gray-900 truncate">{user?.email?.split('@')[0] || 'User'}</p>
                  <p className="text-[8px] font-bold text-secondary uppercase tracking-wider">{role || 'Staff'}</p>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-gray-100 flex gap-1">
                <button
                  onClick={handleSignOut}
                  className="flex-1 flex items-center justify-center px-2 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <LogOut size={11} className="mr-1" /> Sign Out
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
