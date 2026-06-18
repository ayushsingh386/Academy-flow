import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Plus, Edit, Archive, Search, 
  ChevronLeft, ChevronsUpDown, ChevronsLeft, ChevronsRight, 
  Users, AlertTriangle, Check, X, MoreVertical, Key, UserPlus, Shield, Calendar
} from 'lucide-react';
import { fetchWithAuth, getCachedData } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

interface Coach {
  id: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  email: string;
  phone: string | null;
  specialization: string | null;
  experience_years: number | null;
  time_slot: string | null;
  username: string;
  availability_status: 'Available' | 'Not Available' | 'Class' | 'Demo';
  is_frozen: boolean;
  role: 'Admin' | 'Manager' | 'Coach' | 'Student';
  is_archived?: boolean;
}

interface Student {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  coach_id: string | null;
  is_archived: boolean;
}

const CoachesPage: React.FC = () => {
  const { academy, role: userRole } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const cachedActive = getCachedData<Coach[]>('/coaches');
  const cachedArchived = getCachedData<Coach[]>('/coaches/archived');
  
  const initialCoaches = cachedActive ? [
    ...cachedActive.map((c: any) => ({ ...c, is_archived: false })),
    ...(cachedArchived || []).map((c: any) => ({ ...c, is_archived: true }))
  ] : [];

  const [coaches, setCoaches] = useState<Coach[]>(initialCoaches);
  const [loading, setLoading] = useState(!cachedActive);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'archived'>('active');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Sorting states
  const [sortField, setSortField] = useState<keyof Coach>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modal / Menu states
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (activeMenuId) {
      const handleClose = () => {
        setActiveMenuId(null);
        setMenuRect(null);
      };
      window.addEventListener('scroll', handleClose, true);
      window.addEventListener('resize', handleClose);
      return () => {
        window.removeEventListener('scroll', handleClose, true);
        window.removeEventListener('resize', handleClose);
      };
    }
  }, [activeMenuId]);

  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name: string; type: 'archive' | 'send-link' } | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Student assignment modal states
  const [assignmentTargetCoach, setAssignmentTargetCoach] = useState<Coach | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      if (!getCachedData('/coaches')) {
        setLoading(true);
      }
      const [activeCoaches, archivedCoaches] = await Promise.all([
        fetchWithAuth('/coaches'),
        fetchWithAuth('/coaches/archived').catch(() => [])
      ]);

      const combined = [
        ...(activeCoaches || []).map((c: any) => ({ ...c, is_archived: false })),
        ...(archivedCoaches || []).map((c: any) => ({ ...c, is_archived: true }))
      ];

      setCoaches(combined);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load coaches', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (academy) loadData();
  }, [academy, loadData]);

  // Reset pagination when search or tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeTab]);

  // Listen for Escape key on confirmation dialog
  useEffect(() => {
    if (!confirmTarget && !assignmentTargetCoach) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmTarget(null);
        setAssignmentTargetCoach(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmTarget, assignmentTargetCoach]);

  const handleSort = (field: keyof Coach) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleConfirmTrigger = (id: string, name: string, type: 'archive' | 'send-link') => {
    setConfirmTarget({ id, name, type });
    setActiveMenuId(null);
  };

  const handleDialogConfirm = async () => {
    if (!confirmTarget) return;
    const { id, type } = confirmTarget;
    try {
      if (type === 'archive') {
        await fetchWithAuth(`/coaches/${id}/archive`, { method: 'PATCH' });
        toast('Coach archived successfully', 'success');
        loadData();
      } else if (type === 'send-link') {
        await fetchWithAuth(`/coaches/${id}/send-link`, { method: 'POST' });
        toast('Sign-in link sent successfully', 'success');
      }
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setConfirmTarget(null);
    }
  };

  const handleActivate = async (id: string) => {
    try {
      await fetchWithAuth(`/coaches/${id}/restore`, { method: 'PATCH' });
      setSuccessMessage('Coach activated successfully');
      setShowSuccessModal(true);
      loadData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Activation failed', 'error');
    }
  };

  const handleOpenAssignments = async (coach: Coach) => {
    setAssignmentTargetCoach(coach);
    setActiveMenuId(null);
    setStudentSearch('');
    try {
      setLoadingStudents(true);
      const studentData = await fetchWithAuth('/students');
      setStudents(studentData || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load students', 'error');
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleToggleAssignment = async (studentId: string, isCurrentlyAssigned: boolean) => {
    if (!assignmentTargetCoach) return;
    try {
      const payload = { coach_id: isCurrentlyAssigned ? null : assignmentTargetCoach.id };
      await fetchWithAuth(`/students/${studentId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      // Refresh local students state
      setStudents(prev => 
        prev.map(s => s.id === studentId ? { ...s, coach_id: payload.coach_id } : s)
      );
      toast(isCurrentlyAssigned ? 'Student unassigned' : 'Student assigned', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to update assignment', 'error');
    }
  };

  // Counts for tabs
  const totalCount = coaches.length;
  const activeCount = coaches.filter(c => !c.is_archived).length;
  const archivedCount = coaches.filter(c => c.is_archived).length;

  // Filter based on tab
  const tabFiltered = coaches.filter(c => {
    if (activeTab === 'active') return !c.is_archived;
    if (activeTab === 'archived') return c.is_archived;
    return true;
  });

  // Filter based on search term
  const filteredCoaches = tabFiltered.filter(c => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const displayName = (c.name || '').toLowerCase();
    const firstName = (c.first_name || '').toLowerCase();
    const lastName = (c.last_name || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    const phone = (c.phone || '').toLowerCase();
    const username = (c.username || '').toLowerCase();
    const role = (c.role || '').toLowerCase();
    const specialization = (c.specialization || '').toLowerCase();

    return displayName.includes(term) || 
           firstName.includes(term) || 
           lastName.includes(term) || 
           email.includes(term) || 
           phone.includes(term) || 
           username.includes(term) || 
           role.includes(term) || 
           specialization.includes(term);
  });

  // Sort coaches
  const sortedCoaches = [...filteredCoaches].sort((a, b) => {
    const aVal = a[sortField] ?? '';
    const bVal = b[sortField] ?? '';
    if (typeof aVal === 'string') {
      return sortDirection === 'asc' 
        ? aVal.localeCompare(bVal as string) 
        : (bVal as string).localeCompare(aVal);
    } else {
      return sortDirection === 'asc' 
        ? (aVal > bVal ? 1 : -1) 
        : (aVal < bVal ? 1 : -1);
    }
  });

  // Pagination calculation
  const totalPages = Math.ceil(sortedCoaches.length / rowsPerPage) || 1;
  const paginatedCoaches = sortedCoaches.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Available':
        return (
          <span className="px-2 py-0.5 bg-[#def7ec] text-[#03543f] border border-[#bcf0da] rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Available
          </span>
        );
      case 'Not Available':
        return (
          <span className="px-2 py-0.5 bg-[#fde8e8] text-[#9b1c1c] border border-[#f8b4b4] rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Unavailable
          </span>
        );
      case 'Class':
        return (
          <span className="px-2 py-0.5 bg-[#e1effe] text-[#1e429f] border border-[#c3ddfd] rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Class
          </span>
        );
      case 'Demo':
        return (
          <span className="px-2 py-0.5 bg-[#fef9c3] text-[#713f12] border border-[#fef08a] rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Demo
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 bg-[#def7ec] text-[#03543f] border border-[#bcf0da] rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Available
          </span>
        );
    }
  };

  // Filter students by search in the assignment modal
  const filteredStudents = students.filter(s => {
    if (!studentSearch.trim()) return true;
    const term = studentSearch.toLowerCase();
    return (s.name || '').toLowerCase().includes(term) || (s.email || '').toLowerCase().includes(term);
  });

  const assignedStudents = filteredStudents.filter(s => s.coach_id === assignmentTargetCoach?.id);
  const availableStudents = filteredStudents.filter(s => s.coach_id !== assignmentTargetCoach?.id);

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div>
        <button 
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
        >
          <ChevronLeft size={16} />
          Back
        </button>
      </div>

      {/* Header Panel */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary flex flex-col md:flex-row md:items-center md:justify-between p-6 sm:p-8 gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary tracking-tight">
            Coaches Directory
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            Manage academy staff, assign roles, manage student allocations, and handle sign-in link creation.
          </p>
        </div>
        {(userRole === 'Admin' || userRole === 'Owner') && (
          <button 
            onClick={() => navigate('/coaches/add')}
            className="inline-flex items-center gap-2 px-5 py-3 bg-primary hover:bg-primary/95 text-white rounded-2xl font-bold text-xs shadow-md shadow-primary/20 transition-all w-full md:w-auto justify-center cursor-pointer"
          >
            <Plus size={14} /> Add Coach
          </button>
        )}
      </div>

      {/* Tabs Filter Panel */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-6 flex gap-6 w-full md:w-fit">
        {[
          { key: 'all' as const, label: 'All', count: totalCount },
          { key: 'active' as const, label: 'Active', count: activeCount },
          { key: 'archived' as const, label: 'Archived', count: archivedCount }
        ].map((tab) => {
          const isActiveTab = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`py-3 px-1 text-sm font-bold transition-all relative flex items-center justify-center gap-1.5 border-b-2 cursor-pointer outline-none ${
                isActiveTab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-xs font-bold">
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Control / Search Panel */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 space-y-4">
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={18} />
          <input
            type="text"
            placeholder="Search coaches by name, email, specialization, role, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 px-1">
          <Users size={14} className="text-primary" />
          <span>Showing <strong className="font-bold text-slate-900">{filteredCoaches.length}</strong> of <strong className="font-bold text-slate-900">{tabFiltered.length}</strong> coaches</span>
        </div>
      </div>

      {/* Table Card Container */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 overflow-hidden">
        {loading ? (
          <div className="p-12 space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-12 bg-slate-50 border border-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : sortedCoaches.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-primary/5 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary">
              <Shield size={32} />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 mb-1">NO COACHES FOUND</h3>
            <p className="text-slate-400 text-xs font-medium max-w-sm mx-auto">
              {searchTerm ? 'Try adjusting your filters or search terms.' : 'Add a new coach to start managing availability and assignments.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Table Horizontal Scroll Container */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] border-collapse text-left align-middle">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 text-xs font-bold text-slate-700">
                    <th onClick={() => handleSort('name')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Coach Name
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('username')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Username
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('email')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Email
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('phone')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Phone
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('role')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Role
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('specialization')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Specialization
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th onClick={() => handleSort('availability_status')} className="px-6 py-4.5 select-none whitespace-nowrap cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-1">
                        Availability
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {paginatedCoaches.map((coach) => {
                    return (
                      <tr key={coach.id} className="hover:bg-slate-50/40 transition-colors">
                        <td className="px-6 py-4.5 font-bold text-slate-800 text-sm">
                          <Link 
                            to={`/coaches/${coach.id}`}
                            className="hover:text-blue-600 hover:underline transition-colors cursor-pointer"
                          >
                            {coach.name || `${coach.first_name || ''} ${coach.last_name || ''}`}
                          </Link>
                          {coach.is_frozen && (
                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-200">
                              Frozen
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {coach.username}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {coach.email}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {coach.phone || '—'}
                        </td>
                        <td className="px-6 py-4.5">
                          <span className="px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-100 rounded-lg text-xs font-semibold whitespace-nowrap">
                            {coach.role || 'Coach'}
                          </span>
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {coach.specialization || 'Chess Coach'}
                        </td>
                        <td className="px-6 py-4.5">
                          {getStatusBadge(coach.availability_status)}
                        </td>
                        <td className="px-6 py-4.5 whitespace-nowrap relative">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => navigate(`/coaches/${coach.id}/edit`)}
                              className="px-3 py-1.5 bg-[#1a56db] hover:bg-[#1a56db]/90 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm shadow-blue-500/10 cursor-pointer"
                            >
                              <Edit size={12} /> Edit
                            </button>
                            
                            <button
                              onClick={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                if (activeMenuId === coach.id) {
                                  setActiveMenuId(null);
                                  setMenuRect(null);
                                } else {
                                  setActiveMenuId(coach.id);
                                  setMenuRect(rect);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all cursor-pointer"
                            >
                              <MoreVertical size={14} />
                            </button>
                          </div>

                          {activeMenuId === coach.id && menuRect && (
                            <>
                              <div className="fixed inset-0 z-30" onClick={() => { setActiveMenuId(null); setMenuRect(null); }} />
                              <div 
                                className="fixed w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 animate-in fade-in zoom-in-95 duration-100 text-left"
                                style={{
                                  left: `${Math.min(window.innerWidth - 208, Math.max(16, menuRect.right - 192))}px`,
                                  top: `${menuRect.bottom + 4 + 180 > window.innerHeight 
                                    ? menuRect.top - 180 - 4 
                                    : menuRect.bottom + 4}px`
                                }}
                              >
                                <button 
                                  onClick={() => { handleOpenAssignments(coach); setActiveMenuId(null); setMenuRect(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <UserPlus size={14} className="text-slate-400" /> Manage Students
                                </button>
                                <button 
                                  onClick={() => { navigate(`/availability/${coach.id}`); setActiveMenuId(null); setMenuRect(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Calendar size={14} className="text-slate-400" /> View Availability
                                </button>
                                <button 
                                  onClick={() => { handleConfirmTrigger(coach.id, coach.name || coach.username, 'send-link'); setActiveMenuId(null); setMenuRect(null); }}
                                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Key size={14} className="text-slate-400" /> Send Sign-in Link
                                </button>
                                <div className="h-px bg-slate-100 my-1 mx-2" />
                                {!coach.is_archived ? (
                                  <button 
                                    onClick={() => { handleConfirmTrigger(coach.id, coach.name || coach.username, 'archive'); setActiveMenuId(null); setMenuRect(null); }}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#ff8a00] hover:bg-orange-50/50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Archive size={14} /> Archive Coach
                                  </button>
                                ) : (
                                  <button 
                                    onClick={() => { handleActivate(coach.id); setActiveMenuId(null); setMenuRect(null); }}
                                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0e9f6e] hover:bg-green-50/50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Check size={14} /> Activate Coach
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            <div className="px-6 py-4 bg-slate-50/30 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Left count info */}
              <div className="text-sm font-semibold text-slate-500 text-center md:text-left">
                Showing {sortedCoaches.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{' '}
                {Math.min(currentPage * rowsPerPage, sortedCoaches.length)} of {sortedCoaches.length} results
              </div>

              {/* Rows Per Page in Center */}
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
                <span>Rows per page:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-primary transition-all font-semibold"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              {/* Page Buttons on Right */}
              <div className="flex items-center justify-center gap-1 text-sm font-semibold text-slate-500">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-400 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold flex items-center justify-center"
                  title="First Page"
                >
                  <ChevronsLeft size={14} />
                </button>

                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold"
                >
                  Prev
                </button>

                <span className="mx-2 text-slate-700 font-semibold text-sm select-none">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold"
                >
                  Next
                </button>

                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-400 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold flex items-center justify-center"
                  title="Last Page"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Warning Confirmation Dialog Modal (Archiving & Sending Link) */}
      {confirmTarget && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] shadow-xl w-full max-w-lg border-t-8 border-t-amber-500 overflow-hidden relative p-6 sm:p-8 animate-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button 
              onClick={() => setConfirmTarget(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 outline-none transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            {/* Header with Icon and CONFIRM Badge */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-amber-50 rounded-full flex items-center justify-center text-amber-500 flex-shrink-0">
                <AlertTriangle size={24} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-[#fffbeb] text-amber-800 text-[10px] font-extrabold tracking-wider rounded-full uppercase border border-[#fef3c7]">
                    Confirm
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">Please Confirm</h3>
              </div>
            </div>

            {/* Description Text Container */}
            <div className="mt-6 bg-[#fffbeb] border border-[#fef3c7] rounded-2xl p-5 text-sm font-semibold text-[#78350f] leading-relaxed">
              {confirmTarget.type === 'archive' 
                ? `Archive coach "${confirmTarget.name}"? This will suspend their logins but preserve all current batch scheduling data.`
                : `Send a password set link to "${confirmTarget.name}"? This will allow them to login and select a custom password.`}
            </div>

            {/* Action Buttons */}
            <div className="mt-8 flex justify-end gap-3">
              <button
                onClick={() => setConfirmTarget(null)}
                className="px-6 py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm rounded-full transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDialogConfirm}
                className={`px-6 py-3 text-white font-bold text-sm rounded-full transition-all shadow-md cursor-pointer ${
                  confirmTarget.type === 'archive' 
                    ? 'bg-[#e02424] hover:bg-[#c81e1e] shadow-red-500/10'
                    : 'bg-primary hover:bg-primary/95 shadow-primary/10'
                }`}
              >
                {confirmTarget.type === 'archive' ? 'Archive' : 'Send'}
              </button>
            </div>

            {/* Keyboard Hint */}
            <p className="text-center text-[10px] font-bold text-slate-400 mt-4 select-none tracking-wide">
              Press Esc to cancel
            </p>
          </div>
        </div>
      )}

      {/* Success Dialog Modal (On Coach Activation) */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl p-8 border border-slate-100 flex flex-col items-start relative animate-in zoom-in-95 duration-200 border-t-8 border-t-emerald-500 overflow-hidden">
            {/* Close button X */}
            <button 
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="absolute right-6 top-6 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            {/* Success Badge & Icon */}
            <div className="flex items-center">
              <div className="w-12 h-12 rounded-full bg-[#def7ec] text-[#03543f] flex items-center justify-center shrink-0">
                <Check size={22} strokeWidth={3} />
              </div>
              <span className="text-[#03543f] bg-[#def7ec] border border-[#bcf0da] px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ml-3">
                SUCCESS
              </span>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mt-4">
              Success
            </h3>

            <div className="w-full bg-[#f3faf7] border border-[#def7ec] rounded-2xl p-5 text-sm font-semibold text-slate-700 mt-4 leading-relaxed text-left">
              {successMessage}
            </div>

            <button
              type="button"
              onClick={() => setShowSuccessModal(false)}
              className="mt-6 px-7 py-3 bg-primary hover:bg-primary/95 text-white rounded-full font-bold text-sm shadow-md transition-all self-end cursor-pointer"
            >
              Got it
            </button>

            <span className="text-xs text-slate-400 font-semibold mt-4 text-center block w-full">
              Press Esc to close
            </span>
          </div>
        </div>
      )}

      {/* Student Assignment Management Modal */}
      {assignmentTargetCoach && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] shadow-xl w-full max-w-2xl overflow-hidden relative flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200 border border-slate-100">
            {/* Header */}
            <div className="p-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Manage Student Allocations</h3>
                <p className="text-xs font-semibold text-slate-400 mt-1">
                  Assign or unassign students for Coach <strong>{assignmentTargetCoach.name || assignmentTargetCoach.username}</strong>
                </p>
              </div>
              <button 
                onClick={() => setAssignmentTargetCoach(null)}
                className="p-1.5 hover:bg-slate-200/50 rounded-xl transition-all text-slate-400 hover:text-slate-600 outline-none cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body & Search */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4" data-lenis-prevent>
              {/* Local Search Input */}
              <div className="relative group shrink-0">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                <input
                  type="text"
                  placeholder="Search students by name or email..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-11 pr-5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-primary transition-all"
                />
              </div>

              {loadingStudents ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                  <p className="text-xs font-bold text-slate-400 animate-pulse">Loading academy students...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Assigned Students Section */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                      Assigned Students ({assignedStudents.length})
                    </h4>
                    {assignedStudents.length === 0 ? (
                      <p className="text-xs font-semibold text-slate-400 pl-1 italic">No students currently assigned to this coach.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {assignedStudents.map((student) => (
                          <div 
                            key={student.id} 
                            onClick={() => handleToggleAssignment(student.id, true)}
                            className="flex items-center gap-3 p-3.5 bg-primary/5 border border-primary/10 rounded-2xl hover:bg-primary/10 transition-all cursor-pointer select-none"
                          >
                            <input
                              type="checkbox"
                              checked={true}
                              readOnly
                              className="accent-primary w-4 h-4 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-primary truncate">{student.name}</p>
                              <p className="text-[10px] font-semibold text-slate-400 truncate">{student.email || 'No Email'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Available / Unassigned Students Section */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                      Available Students ({availableStudents.length})
                    </h4>
                    {availableStudents.length === 0 ? (
                      <p className="text-xs font-semibold text-slate-400 pl-1 italic">No other available students found matching filters.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {availableStudents.map((student) => (
                          <div 
                            key={student.id} 
                            onClick={() => handleToggleAssignment(student.id, false)}
                            className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-100 rounded-2xl hover:bg-slate-100 transition-all cursor-pointer select-none"
                          >
                            <input
                              type="checkbox"
                              checked={false}
                              readOnly
                              className="accent-primary w-4 h-4 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 truncate">{student.name}</p>
                              <p className="text-[10px] font-semibold text-slate-400 truncate">
                                {student.email || 'No Email'} {student.coach_id ? '• (Assigned elsewhere)' : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                onClick={() => setAssignmentTargetCoach(null)}
                className="px-6 py-2.5 bg-primary hover:bg-primary/95 text-white rounded-full font-bold text-xs shadow-md shadow-primary/20 transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CoachesPage;
