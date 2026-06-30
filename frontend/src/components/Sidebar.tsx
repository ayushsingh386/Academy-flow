import React, { memo, useCallback, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, BookOpen, X,
  PlusSquare, ChevronLeft, ChevronRight,
  Layers, IndianRupee, Crown, Send, PieChart, CheckCircle2, AlertTriangle,
  UserCheck, Magnet, ShieldCheck, LogOut, PlayCircle, Users, PenTool,
  Building2, Zap, FileText, CalendarDays, Calendar, Wallet, Bell, HelpCircle
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ImageWithLoader } from './ImageWithLoader';


const NAV_ITEMS = [
  { to: '/dashboard',          icon: LayoutDashboard, label: 'Dashboard',      section: 'overview' },
  
  // Growth
  { to: '/leads',              icon: Magnet,          label: 'Leads',           section: 'growth' },
  { to: '/demos',              icon: PlayCircle,      label: 'Demo Management', section: 'growth' },
  { to: '/communications',     icon: Send,            label: 'Messages',       section: 'growth' },
  
  // Manage
  { to: '/branches',           icon: Building2,       label: 'Branches',       section: 'manage' },
  { to: '/levels',             icon: Zap,             label: 'Levels',         section: 'manage' },
  { to: '/batches',            icon: Layers,          label: 'Batches',        section: 'manage' },
  { to: '/managers',           icon: Users,           label: 'Managers',       section: 'manage' },
  { to: '/coaches',            icon: UserCheck,       label: 'Coaches',        section: 'manage' },
  { to: '/students',           icon: Users,           label: 'Students',       section: 'manage' },
  { to: '/students/at-risk',   icon: AlertTriangle,   label: 'At-Risk Students', section: 'manage' },
  { to: '/enrollments',        icon: FileText,        label: 'Enrollments',    section: 'manage' },
  { to: '/sessions',           icon: CalendarDays,    label: 'Sessions',       section: 'manage' },

  // Reports
  { to: '/reports',            icon: PieChart,        label: 'Reports',        section: 'reports' },

  // Finance
  { to: '/payments',           icon: IndianRupee,     label: 'Fees & Payments', section: 'finance' },
  { to: '/admin/fee-reminders', icon: Send,            label: 'Fee Reminders',   section: 'finance' },
  { to: '/settings?tab=billing', icon: Crown,           label: 'Academy Plan',   section: 'finance' },
  
  // Others
  { to: '/assignments',        icon: PenTool,         label: 'Homework',       section: 'operations' },
  { to: '/attendance-monthly', icon: CheckCircle2,    label: 'Attendance',     section: 'operations' },
  { to: '/syllabus',           icon: BookOpen,        label: 'Syllabus',       section: 'admin' },
  { to: '/emergency-log',      icon: AlertTriangle,   label: 'Emergency Logs', section: 'admin' },
  { to: '/extra-sessions',     icon: PlusSquare,      label: 'Extra Sessions',  section: 'admin' },
  { to: '/settings?tab=users', icon: ShieldCheck,     label: 'Staff Members',   section: 'admin' },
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
      collapsed ? 'justify-center p-2' : 'px-3 py-2 gap-3'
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
        <p className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">{label}</p>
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
            <item.icon className="shrink-0" size={collapsed ? 18 : 16} strokeWidth={2.5} />
            {!collapsed && (
              <span className="text-sm font-semibold truncate">{item.label}</span>
            )}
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
    if ((role === 'Owner' || role === 'Admin') && (item.label as string) === 'Availability') return false;
    if (role === 'Owner' || role === 'Admin') return true;
    
    if (role === 'Manager') {
      const allowedLabels = [
        'Dashboard', 'Branches', 'Levels', 'Batches', 'Coaches', 'Students', 
        'Wallet Top-up', 'Fees & Payments', 'Enrollments', 'Sessions', 'Calendar', 'Reports'
      ];
      return allowedLabels.includes(item.label as string);
    }

    if (role === 'Coach' && item.label === 'Dashboard') return false;
    if (role === 'Coach' && (item.label as string) === 'Availability') return true;

    const permissionLabel = item.label === 'At-Risk Students' ? 'Students' : item.label;
    const hasBasePermission = permissions.includes(permissionLabel);
    const hasGranularPermission = permissions.some(p => p.startsWith(`${permissionLabel}:`));
    const hasWildcard = permissions.includes('*');
    return hasBasePermission || hasGranularPermission || hasWildcard;
  };

  const overview = NAV_ITEMS.filter(item => item.section === 'overview' && shouldShow(item));
  const growth = NAV_ITEMS.filter(item => item.section === 'growth' && shouldShow(item));
  const manage = NAV_ITEMS.filter(item => item.section === 'manage' && shouldShow(item));
  const operations = NAV_ITEMS.filter(item => item.section === 'operations' && shouldShow(item));
  const finance = NAV_ITEMS.filter(item => item.section === 'finance' && shouldShow(item));
  const admin = NAV_ITEMS.filter(item => item.section === 'admin' && shouldShow(item));
  const reports = NAV_ITEMS.filter(item => item.section === 'reports' && shouldShow(item));

  // Custom Coach Navigation matching Screenshot 1
  const renderCoachCustomNav = () => {
    const getCoachLinkClass = (path: string, exact = false) => {
      const isActive = exact 
        ? location.pathname === path || location.pathname === '/coach'
        : location.pathname.startsWith(path);

      return `flex items-center rounded-2xl transition-all group relative font-bold text-sm ${
        collapsed ? 'justify-center p-2.5' : 'px-4 py-3 gap-3'
      } ${
        isActive
          ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/20'
          : 'text-slate-500 hover:bg-purple-50 hover:text-purple-600'
      }`;
    };

    return (
      <div className="space-y-4 pt-2">
        {/* Main Dashboard item */}
        <NavLink to="/dashboard" className={() => getCoachLinkClass('/dashboard', true)}>
          <LayoutDashboard size={18} />
          {!collapsed && <span>Dashboard</span>}
        </NavLink>

        {/* MANAGE */}
        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">MANAGE</p>}
          <NavLink to="/students" className={() => getCoachLinkClass('/students')}>
            <Users size={18} />
            {!collapsed && <span>Students</span>}
          </NavLink>
          <NavLink to="/levels" className={() => getCoachLinkClass('/levels')}>
            <Zap size={18} />
            {!collapsed && <span>Levels</span>}
          </NavLink>
          <NavLink to="/sessions" className={() => getCoachLinkClass('/sessions')}>
            <CalendarDays size={18} />
            {!collapsed && <span>Sessions</span>}
          </NavLink>
          <NavLink to="/attendance-monthly" className={() => getCoachLinkClass('/attendance-monthly')}>
            <Calendar size={18} />
            {!collapsed && <span>Calendar</span>}
          </NavLink>
          <NavLink to="/enrollments" className={() => getCoachLinkClass('/enrollments')}>
            <FileText size={18} />
            {!collapsed && <span>Enrollments</span>}
          </NavLink>
        </div>

        {/* REPORTS */}
        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">REPORTS</p>}
          <NavLink to="/reports" className={() => getCoachLinkClass('/reports')}>
            <PieChart size={18} />
            {!collapsed && <span>Reports</span>}
          </NavLink>
        </div>

        {/* HELP */}
        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">HELP</p>}
          <NavLink to="/settings" className={() => getCoachLinkClass('/settings')}>
            <HelpCircle size={18} />
            {!collapsed && <span>FAQ</span>}
          </NavLink>
        </div>
      </div>
    );
  };

  // Custom Student Navigation helper
  const renderStudentCustomNav = () => {
    const params = new URLSearchParams(location.search);
    const activeTab = params.get('tab') || 'dashboard';

    const getStudentLinkClass = (tabName: string, isDashboardRoot = false) => {
      const isActive = isDashboardRoot 
        ? (location.pathname === '/student' && !params.get('tab')) || activeTab === 'dashboard'
        : activeTab === tabName;

      return `flex items-center rounded-2xl transition-all group relative font-bold text-sm ${
        collapsed ? 'justify-center p-2.5' : 'px-4 py-3 gap-3'
      } ${
        isActive
          ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/20'
          : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
      }`;
    };

    return (
      <div className="space-y-4 pt-2">
        <NavLink to="/student?tab=dashboard" className={() => getStudentLinkClass('dashboard', true)}>
          <LayoutDashboard size={18} />
          {!collapsed && <span>Dashboard</span>}
        </NavLink>

        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">MY ACCOUNT</p>}
          <NavLink to="/student?tab=sessions" className={() => getStudentLinkClass('sessions')}>
            <CalendarDays size={18} />
            {!collapsed && <span>My Sessions</span>}
          </NavLink>
          <NavLink to="/student?tab=calendar" className={() => getStudentLinkClass('calendar')}>
            <Calendar size={18} />
            {!collapsed && <span>Calendar</span>}
          </NavLink>
          <NavLink to="/student?tab=enrollments" className={() => getStudentLinkClass('enrollments')}>
            <FileText size={18} />
            {!collapsed && <span>My Enrollments</span>}
          </NavLink>
          <NavLink to="/student?tab=statement" className={() => getStudentLinkClass('statement')}>
            <PieChart size={18} />
            {!collapsed && <span>Session Statement</span>}
          </NavLink>
        </div>

        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">FINANCES</p>}
          <NavLink to="/student?tab=wallet" className={() => getStudentLinkClass('wallet')}>
            <Wallet size={18} />
            {!collapsed && <span>My Wallet</span>}
          </NavLink>
        </div>

        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">SETTINGS</p>}
          <NavLink to="/student?tab=notifications" className={() => getStudentLinkClass('notifications')}>
            <Bell size={18} />
            {!collapsed && <span>Notifications</span>}
          </NavLink>
        </div>

        <div className="space-y-1 pt-2">
          {!collapsed && <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">HELP</p>}
          <NavLink to="/student?tab=faq" className={() => getStudentLinkClass('faq')}>
            <HelpCircle size={18} />
            {!collapsed && <span>FAQ</span>}
          </NavLink>
        </div>
      </div>
    );
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col
          ${role === 'Student' ? 'bg-[#0f172a] text-white border-r border-slate-800' : 'bg-white border-r border-gray-100'}
          shadow-[4px_0_24px_rgba(0,0,0,0.06)]
          transform transition-all duration-300 ease-out
          md:sticky md:top-0 md:h-screen md:translate-x-0 md:flex md:shadow-none
          ${open ? 'translate-x-0' : '-translate-x-full'}
          ${collapsed ? 'w-[64px]' : 'w-64 md:w-60'}
        `}
      >
        <div className={`flex items-center shrink-0 ${role === 'Student' ? 'border-b border-slate-800' : 'border-b border-gray-100'} ${collapsed ? 'flex-col gap-1.5 py-3 px-0' : 'justify-between p-3'}`}>
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
            <div className="w-7 h-7 rounded-lg overflow-hidden shadow-sm shadow-primary/20 shrink-0 bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center">
              <ImageWithLoader
                src={academy?.logo_url}
                alt="Academy logo"
                className="w-full h-full object-cover"
                containerClassName="w-full h-full"
                spinnerClassName="text-white w-3 h-3"
                fallbackTemplate={<span className="text-white font-bold text-xs">{academyInitial}</span>}
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className={`text-sm font-bold tracking-tight leading-tight truncate max-w-[140px] ${role === 'Student' ? 'text-white' : 'text-gray-900'}`}>{academyName}</h1>
                <p className="text-[10px] uppercase font-bold text-secondary tracking-widest mt-0.5">Management</p>
              </div>
            )}
          </div>

          <button
            onClick={collapsed ? onToggleCollapse : onClose}
            className="p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors md:hidden"
            aria-label="Close sidebar"
          >
            <X size={14} />
          </button>
        </div>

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

        <nav 
          data-lenis-prevent
          className={`flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pb-3 ${collapsed ? 'px-1.5 pt-1.5' : 'px-2.5 pt-1'}`}
        >
          {role === 'Student' ? renderStudentCustomNav() : role === 'Coach' ? renderCoachCustomNav() : (
            <>
              {overview.length > 0 && renderSection('Overview', overview)}
              {growth.length > 0 && renderSection('Growth', growth)}
              {manage.length > 0 && renderSection('Manage', manage)}
              {reports.length > 0 && renderSection('Reports', reports)}
              {finance.length > 0 && renderSection('Finance', finance)}
              {operations.length > 0 && renderSection('School Operations', operations)}
              {admin.length > 0 && renderSection('Admin', admin)}
            </>
          )}
        </nav>

        <div className={`shrink-0 ${role === 'Student' ? 'border-t border-slate-800' : 'border-t border-gray-100'} ${collapsed ? 'p-1.5' : 'p-2.5'}`}>
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-xs uppercase shadow-sm">
                {user?.email?.charAt(0) || 'U'}
              </div>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Sign Out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-gray-50/80">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-primary/90 flex items-center justify-center text-white font-bold text-xs uppercase shadow-sm shrink-0">
                  {user?.email?.charAt(0) || 'U'}
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-bold truncate ${role === 'Student' ? 'text-slate-900' : 'text-gray-900'}`}>{user?.email?.split('@')[0] || 'User'}</p>
                  <p className="text-[10px] text-gray-400 capitalize truncate font-medium">{role || 'Member'}</p>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                title="Sign Out"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default memo(Sidebar);
