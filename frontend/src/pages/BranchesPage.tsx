import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, Plus, Edit, Archive, CheckCircle2, 
  XCircle, Search, ChevronLeft, ChevronsUpDown, 
  ChevronsLeft, ChevronsRight, Users, AlertTriangle, Check, X
} from 'lucide-react';
import { fetchWithAuth, getCachedData } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

interface Branch {
  id: string;
  name: string;
  address: string | null;
  contact_number: string | null;
  is_active: boolean;
  mode: 'offline' | 'online' | 'hybrid';
}

interface StaffMember {
  id: string;
  full_name: string | null;
  username: string;
  role: string;
}

interface DetailedAddress {
  code?: string;
  manager_id?: string;
  address_line1?: string;
  address_line2?: string;
  country?: string;
  province?: string;
  city?: string;
  postcode?: string;
  latitude?: string;
  longitude?: string;
}

const BranchesPage: React.FC = () => {
  const { academy } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const cachedBranches = getCachedData<Branch[]>('/branches?include_inactive=true');
  const cachedStaff = getCachedData<StaffMember[]>('/staff');

  const [branches, setBranches] = useState<Branch[]>(cachedBranches || []);
  const [staff, setStaff] = useState<StaffMember[]>(cachedStaff || []);
  const [loading, setLoading] = useState(!cachedBranches);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'archived'>('active');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Archive modal state
  const [archiveTarget, setArchiveTarget] = useState<{ id: string; name: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      if (!getCachedData('/branches?include_inactive=true')) {
        setLoading(true);
      }
      const [branchesData, staffData] = await Promise.all([
        fetchWithAuth('/branches?include_inactive=true'),
        fetchWithAuth('/staff').catch(() => [])
      ]);
      setBranches(branchesData || []);
      setStaff(staffData || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load data', 'error');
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

  // Handle Escape key to close archive confirmation modal
  useEffect(() => {
    if (!archiveTarget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setArchiveTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [archiveTarget]);

  const handleDeleteTrigger = (id: string, name: string) => {
    setArchiveTarget({ id, name });
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    const { id } = archiveTarget;
    try {
      const found = branches.find(b => b.id === id);
      if (!found) return;

      const payload = {
        name: found.name,
        address: found.address,
        contact_number: found.contact_number,
        mode: found.mode,
        is_active: false
      };

      await fetchWithAuth(`/branches/${id}`, { 
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      toast('Branch archived successfully', 'success');
      loadData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An error occurred', 'error');
    } finally {
      setArchiveTarget(null);
    }
  };

  const handleActivate = async (id: string) => {
    try {
      const found = branches.find(b => b.id === id);
      if (!found) return;

      const payload = {
        name: found.name,
        address: found.address,
        contact_number: found.contact_number,
        mode: found.mode,
        is_active: true
      };

      await fetchWithAuth(`/branches/${id}`, { 
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      toast('Branch activated successfully', 'success');
      loadData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An error occurred', 'error');
    }
  };

  const parseBranchAddress = (addressStr: string | null): DetailedAddress => {
    if (!addressStr) return {};
    try {
      const parsed = JSON.parse(addressStr);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    } catch {
      return { address_line1: addressStr };
    }
    return { address_line1: addressStr };
  };

  // Counts for tabs
  const totalCount = branches.length;
  const activeCount = branches.filter(b => b.is_active !== false).length;
  const archivedCount = branches.filter(b => b.is_active === false).length;

  // Filter based on tab
  const tabFiltered = branches.filter(b => {
    if (activeTab === 'active') return b.is_active !== false;
    if (activeTab === 'archived') return b.is_active === false;
    return true;
  });

  // Filter based on search term
  const filteredBranches = tabFiltered.filter(b => {
    if (!searchTerm.trim()) return true;

    const term = searchTerm.toLowerCase();
    const addrObj = parseBranchAddress(b.address);
    const code = (addrObj.code || '').toLowerCase();
    const name = b.name.toLowerCase();
    const phone = (b.contact_number || '').toLowerCase();
    const id = b.id.toLowerCase();
    
    // Find manager name
    const manager = staff.find(s => s.id === addrObj.manager_id);
    const managerName = manager ? (manager.full_name || manager.username || '').toLowerCase() : '';

    return name.includes(term) || 
           code.includes(term) || 
           phone.includes(term) || 
           managerName.includes(term) ||
           id.includes(term);
  });

  // Pagination calculation
  const totalPages = Math.ceil(filteredBranches.length / rowsPerPage) || 1;
  const paginatedBranches = filteredBranches.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const getBranchModeBadge = (mode: string) => {
    let modeText = 'Offline';
    if (mode === 'hybrid') modeText = 'Online + Offline';
    else if (mode === 'online') modeText = 'Online';

    return (
      <span className="px-2.5 py-1 bg-[#ebf5ff] text-[#1e429f] border border-[#c3ddfd] rounded-lg text-xs font-semibold inline-block whitespace-nowrap">
        {modeText}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div>
        <button 
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all"
        >
          <ChevronLeft size={16} />
          Back
        </button>
      </div>

      {/* Header Panel */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary flex flex-col md:flex-row md:items-center md:justify-between p-6 sm:p-8 gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary tracking-tight">
            Branches
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            Manage academy branches, archive older locations, and keep operations tidy.
          </p>
        </div>
        <button 
          onClick={() => navigate('/branches/new')}
          className="inline-flex items-center gap-2 px-5 py-3 bg-primary hover:bg-primary/95 text-white rounded-2xl font-bold text-xs shadow-md shadow-primary/20 transition-all w-full md:w-auto justify-center"
        >
          <Plus size={14} /> Add Branch
        </button>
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
            placeholder="Search branches by name, code, phone, manager, or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 px-1">
          <Users size={14} className="text-primary" />
          <span>Showing <strong className="font-bold text-slate-900">{filteredBranches.length}</strong> of <strong className="font-bold text-slate-900">{tabFiltered.length}</strong> branches</span>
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
        ) : filteredBranches.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 bg-primary/5 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary">
              <Building2 size={32} />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 mb-1">NO BRANCHES FOUND</h3>
            <p className="text-slate-400 text-xs font-medium max-w-sm mx-auto">
              {searchTerm ? 'Try adjusting your filters or search terms.' : 'Add a new branch to start expanding your academy footprint.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Table Horizontal Scroll Container */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] border-collapse text-left align-middle">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 text-xs font-bold text-slate-700">
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Branch Name
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Code
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Phone
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Mode
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Managed by
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        Status
                        <ChevronsUpDown size={12} className="text-slate-400" />
                      </div>
                    </th>
                    <th className="px-6 py-4.5 select-none whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {paginatedBranches.map((branch) => {
                    const addrObj = parseBranchAddress(branch.address);
                    const manager = staff.find(s => s.id === addrObj.manager_id);
                    const managerName = manager ? (manager.full_name || manager.username) : '—';

                    return (
                      <tr key={branch.id} className="hover:bg-slate-50/40 transition-colors">
                        <td className="px-6 py-4.5 font-semibold text-slate-800 text-sm">
                          {branch.name}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {addrObj.code || '—'}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {branch.contact_number || '—'}
                        </td>
                        <td className="px-6 py-4.5">
                          {getBranchModeBadge(branch.mode)}
                        </td>
                        <td className="px-6 py-4.5 text-slate-500 font-semibold text-sm">
                          {managerName}
                        </td>
                        <td className="px-6 py-4.5">
                          {branch.is_active !== false ? (
                            <span className="px-2.5 py-1 bg-[#def7ec] text-[#03543f] border border-[#bcf0da] rounded-full text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap">
                              <CheckCircle2 size={12} /> Active
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                              <XCircle size={12} className="text-slate-500 fill-slate-200" /> Archived
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => navigate(`/branches/${branch.id}/edit`)}
                              className="px-3 py-1.5 bg-[#1a56db] hover:bg-[#1a56db]/90 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm shadow-blue-500/10"
                            >
                              <Edit size={12} /> Edit
                            </button>
                            {branch.is_active !== false ? (
                              <button
                                onClick={() => handleDeleteTrigger(branch.id, branch.name)}
                                className="px-3 py-1.5 bg-[#ff8a00] hover:bg-[#e07a00] text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm shadow-orange-500/10"
                              >
                                <Archive size={12} /> Archive
                              </button>
                            ) : (
                              <button
                                onClick={() => handleActivate(branch.id)}
                                className="px-3 py-1.5 bg-[#0e9f6e] hover:bg-[#0b8a5c] text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm shadow-green-500/10 animate-in fade-in duration-200"
                                title="Activate branch"
                              >
                                <Check size={12} /> Activate
                              </button>
                            )}
                          </div>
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
                Showing {filteredBranches.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{' '}
                {Math.min(currentPage * rowsPerPage, filteredBranches.length)} of {filteredBranches.length} results
              </div>

              {/* Rows Per Page in Center */}
              <div className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
                <span>Rows per page:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1); // Reset to page 1 on scale change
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
                {/* First page button */}
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-400 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold flex items-center justify-center"
                  title="First Page"
                >
                  <ChevronsLeft size={14} />
                </button>

                {/* Prev page button */}
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold"
                >
                  Prev
                </button>

                {/* Page indicator */}
                <span className="mx-2 text-slate-700 font-semibold text-sm select-none">
                  Page {currentPage} of {totalPages}
                </span>

                {/* Next page button */}
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold"
                >
                  Next
                </button>

                {/* Last page button */}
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
      {/* Custom Archive Confirmation Dialog Modal */}
      {archiveTarget && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] shadow-xl w-full max-w-lg border-t-8 border-t-amber-500 overflow-hidden relative p-6 sm:p-8 animate-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button 
              onClick={() => setArchiveTarget(null)}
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
              Archive this branch? This will deactivate it but keep its data.
            </div>

            {/* Action Buttons */}
            <div className="mt-8 flex justify-end gap-3">
              <button
                onClick={() => setArchiveTarget(null)}
                className="px-6 py-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm rounded-full transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleArchiveConfirm}
                className="px-6 py-3 bg-[#e02424] hover:bg-[#c81e1e] text-white font-bold text-sm rounded-full transition-all shadow-md shadow-red-500/10 cursor-pointer"
              >
                Archive
              </button>
            </div>

            {/* Keyboard Hint */}
            <p className="text-center text-[10px] font-bold text-slate-400 mt-4 select-none tracking-wide">
              Press Esc to cancel
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default BranchesPage;
