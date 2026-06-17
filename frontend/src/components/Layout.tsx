import React, { useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Menu, LayoutDashboard, Users, Calendar, CreditCard } from 'lucide-react';
import AlertsBell from './AlertsBell';
import Sidebar from './Sidebar';
import { ThemeToggle } from './ThemeToggle';

interface LayoutProps {
  children: React.ReactNode;
}

// Bottom nav items — 5 most-used links for mobile
const BOTTOM_NAV = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { path: '/leads',     icon: Users,           label: 'Leads' },
  { path: '/demos',     icon: Calendar,        label: 'Demos' },
  { path: '/students',  icon: Users,           label: 'Students' },
  { path: '/payments',  icon: CreditCard,      label: 'Payments' },
];

// Page title map
const PAGE_TITLES: Record<string, string> = {
  '/dashboard':          'Dashboard',
  '/leads':              'Leads',
  '/demos':              'Demos',
  '/students':           'Students',
  '/batches':            'Batches',
  '/syllabus':           'Syllabus',
  '/payments':           'Payments',
  '/coaches/:id':        'Profile',
  '/coaches':            'Coaches',
  '/managers/:id':       'Profile',
  '/managers':           'Managers',
  '/reports':            'Reports',
  '/assignments':        'Assignments',
  '/communications':     'Communications',
  '/automation':         'Automation & Workflows',
  '/settings':           'Settings',
  '/subscription':       'Subscription',
  '/attendance-monthly': 'Attendance Register',
  '/sessions':           'Sessions',
  '/extra-sessions':     'Extra Sessions',
  '/emergency-log':      'Emergency Log',
};

const COLLAPSED_KEY = 'sidebar_collapsed';

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Persist collapse state in localStorage
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === 'true'; } catch { return false; }
  });

  const { role, academy } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const openSidebar    = useCallback(() => setSidebarOpen(true),  []);
  const closeSidebar   = useCallback(() => setSidebarOpen(false), []);
  const toggleCollapse = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(COLLAPSED_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const [now] = useState(() => Date.now());
  const trialDaysLeft = academy?.trial_expires_at 
    ? Math.ceil((new Date(academy.trial_expires_at).getTime() - now) / (1000 * 60 * 60 * 24))
    : 0;

  // Find page title — match prefix for nested routes like /students/:id
  const pageTitle = Object.entries(PAGE_TITLES).find(([path]) => {
    if (path.includes('/:id')) {
      const base = path.replace('/:id', '');
      return location.pathname.startsWith(base + '/') && location.pathname !== base;
    }
    return location.pathname === path || location.pathname.startsWith(path + '/');
  })?.[1] ?? 'Overview';

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* ── Sidebar ── */}
      <Sidebar
        open={sidebarOpen}
        onClose={closeSidebar}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleCollapse}
      />

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* ── Top header ── */}
        <header className="sticky top-0 h-14 sm:h-16 bg-transparent border-b border-gray-100 flex items-center justify-between px-4 sm:px-6 z-30 shadow-sm shadow-gray-100/80 shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              className="p-2 text-gray-500 md:hidden hover:bg-gray-100 rounded-xl transition-all"
              onClick={openSidebar}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              {pageTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {/* Trial Badge */}
            {academy?.subscription_status === 'trial' && (
              <div 
                onClick={() => navigate('/pricing')}
                className="hidden md:flex items-center gap-2 px-3 py-1 bg-amber-50 border border-amber-200 rounded-lg cursor-pointer hover:bg-amber-100 transition-colors"
              >
                <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-amber-600 uppercase tracking-tighter leading-none">Trial Mode</span>
                  {academy.trial_expires_at && (
                    <span className="text-[9px] font-bold text-amber-500 leading-none">
                      {trialDaysLeft} days left
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Role + date — hide on small phones */}
            <div className="hidden sm:flex flex-col items-end">
              <p className="text-[10px] font-bold text-secondary uppercase tracking-[0.2em]">{role}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                {new Date().toLocaleDateString('en-GB')}
              </p>
            </div>
            <AlertsBell />
            <ThemeToggle />
            <button
              onClick={() => navigate('/settings')}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl bg-slate-50 border border-slate-100 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all"
              aria-label="Settings"
            >
              <span className="text-sm font-bold">
                {role?.[0] ?? '?'}
              </span>
            </button>
          </div>
        </header>

        {/* ── Content area ── */}
        <main className="flex-1 relative bg-gray-50/30">
          <div className="max-w-7xl mx-auto px-ag pt-4 pb-24 md:pb-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            {children}
          </div>
        </main>

        {/* ── Mobile bottom navigation ── */}
        <nav className="bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-100 flex items-stretch shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe">
          {BOTTOM_NAV.map(({ path, icon: Icon, label }) => {
            const isActive = location.pathname === path || location.pathname.startsWith(path + '/');
            return (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={`flex-1 flex flex-col items-center justify-center py-3 md:py-2.5 gap-1 transition-all relative ${
                  isActive ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={isActive ? 3 : 2} className={isActive ? 'scale-110 transition-transform' : ''} />
                <span className="text-[8px] font-bold uppercase tracking-[0.1em]">{label}</span>
                {isActive && (
                  <span className="absolute bottom-0 w-8 h-1 bg-blue-600 rounded-t-full shadow-[0_-2px_8px_rgba(37,99,235,0.4)]" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

export default Layout;
