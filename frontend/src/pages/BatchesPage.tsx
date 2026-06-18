import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWithAuth, getCachedData } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  Plus, Edit, XCircle, Search, ChevronLeft, 
  ChevronsLeft, ChevronsRight, Users, 
  Download, Loader2, BookOpen, Shield, Building2, Calendar,
  Wallet, Archive
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';

interface Coach { 
  id: string; 
  name: string; 
  email?: string; 
}

interface Branch {
  id: string;
  name: string;
}

interface Level {
  id: string;
  name: string;
}

interface Batch {
  id: string; 
  name: string; 
  level: string; 
  time_slot: string;
  capacity: number; 
  coach_id: string; 
  is_active: boolean; 
  coaches?: Coach | null;
  mode: 'ONLINE' | 'OFFLINE'; 
  days: string[];
  branch_id: string | null;
  student_count?: number;
  billing_charges_mode?: string;
  session_charge?: number;
  carry_forward_policy?: string;
}

const BatchesPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, academy } = useAuth();
  const { toast } = useToast();

  const cachedBatches = getCachedData<Batch[]>('/batches');
  const cachedBranches = getCachedData<Branch[]>('/branches?include_inactive=true');
  const cachedLevels = getCachedData<Level[]>('/levels');

  const [batches, setBatches] = useState<Batch[]>(cachedBatches || []);
  const [branches, setBranches] = useState<Branch[]>(cachedBranches || []);
  const [levels, setLevels] = useState<Level[]>(cachedLevels || []);
  const [loading, setLoading] = useState<boolean>(!cachedBatches);
  
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeBranchId, setActiveBranchId] = useState<string>('all');

  // Pagination states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  // Attendance Export Modal States
  const [exporting, setExporting] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportRange, setExportRange] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const [exportBatch, setExportBatch] = useState<{ id: string; name: string } | null>(null);

  const loadData = useCallback(async () => {
    if (!academy) return;
    try {
      if (!getCachedData('/batches')) {
        setLoading(true); 
      }
      const [batchesData, branchesData, levelsData] = await Promise.all([
        fetchWithAuth('/batches'),
        fetchWithAuth('/branches?include_inactive=true'),
        fetchWithAuth('/levels').catch(() => [])
      ]);
      setBatches(batchesData || []);
      setBranches(branchesData || []);
      setLevels(levelsData || []);
    } catch (err: unknown) { 
      toast(err instanceof Error ? err.message : 'Failed to load data', 'error'); 
    } finally { 
      setLoading(false); 
    }
  }, [academy, toast]);

  useEffect(() => { 
    loadData(); 
  }, [loadData]);

  // Reset page when search or tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeBranchId]);

  const handleExportAttendance = async () => {
    if (!exportBatch) return;
    try {
      setExporting(exportBatch.id);
      let url = `/attendance/export?batch_id=${exportBatch.id}`;
      if (exportRange.start) url += `&start_date=${exportRange.start}`;
      if (exportRange.end) url += `&end_date=${exportRange.end}`;
      
      const res: Response = await fetchWithAuth(url, { isBlob: true });
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `Attendance_${exportBatch.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
      
      toast('Attendance report downloaded successfully', 'success');
      setIsExportModalOpen(false);
      setExportBatch(null);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to export attendance', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleToggleBatch = async (batch: Batch) => {
    try {
      await fetchWithAuth(`/batches/${batch.id}/toggle`, { method: 'PATCH' });
      toast(`Batch status updated successfully`, 'success');
      loadData();
    } catch (err: unknown) { 
      toast(err instanceof Error ? err.message : 'Operation failed', 'error'); 
    }
  };

  const getBranchCount = (branchId: string) => {
    return batches.filter(b => b.branch_id === branchId).length;
  };

  // Branch counts

  // Filter based on active branch tab
  const tabFiltered = batches.filter(b => {
    if (activeBranchId === 'all') return true;
    return b.branch_id === activeBranchId;
  });

  // Filter based on search term
  const filteredBatches = tabFiltered.filter(b => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const name = b.name.toLowerCase();
    const level = (b.level || '').toLowerCase();
    const coachName = (b.coaches?.name || '').toLowerCase();
    const id = b.id.toLowerCase();

    return name.includes(term) || 
           level.includes(term) || 
           coachName.includes(term) ||
           id.includes(term);
  });

  // Sort batches by name ascending
  const sortedBatches = [...filteredBatches].sort((a, b) => a.name.localeCompare(b.name));

  // Pagination calculation
  const totalPages = Math.ceil(sortedBatches.length / rowsPerPage) || 1;
  const paginatedBatches = sortedBatches.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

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
            Batches Directory
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            Manage your academy schedules, track student counts per batch, and organize curriculum paths.
          </p>
        </div>
        {(role === 'Owner' || role === 'Admin') && (
          <button 
            onClick={() => navigate('/batches/add')}
            className="inline-flex items-center gap-2 px-5 py-3 bg-primary hover:bg-primary/95 text-white rounded-2xl font-bold text-xs shadow-md shadow-primary/20 transition-all w-full md:w-auto justify-center cursor-pointer"
          >
            <Plus size={14} /> Add Batch
          </button>
        )}
      </div>

      {/* Tabs Filter Panel */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm px-6 flex gap-6 w-full overflow-x-auto scrollbar-hide">
        {[
          { key: 'all', label: 'All', count: batches.length },
          ...branches.map(b => ({ key: b.id, label: b.name, count: getBranchCount(b.id) }))
        ].map((tab) => {
          const isActiveTab = activeBranchId === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveBranchId(tab.key)}
              className={`py-3 px-1 text-sm font-bold transition-all relative flex items-center justify-center gap-1.5 border-b-2 cursor-pointer outline-none whitespace-nowrap ${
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
            placeholder="Search batches by name, ID, or level..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 px-1">
          <Users size={14} className="text-primary" />
          <span>Showing <strong className="font-bold text-slate-900">{filteredBatches.length}</strong> of <strong className="font-bold text-slate-900">{tabFiltered.length}</strong> batches</span>
        </div>
      </div>

      {/* Cards Grid Container */}
      <div className="rounded-3xl overflow-hidden">
        {loading ? (
          <div className="bg-white p-12 space-y-4 rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-28 bg-slate-50 border border-slate-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : sortedBatches.length === 0 ? (
          <div className="bg-white p-16 text-center rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40">
            <div className="w-16 h-16 bg-primary/5 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary">
              <BookOpen size={32} />
            </div>
            <h3 className="text-base font-extrabold text-slate-900 mb-1">NO BATCHES FOUND</h3>
            <p className="text-slate-400 text-xs font-medium max-w-sm mx-auto">
              {searchTerm ? 'Try adjusting your filters or search terms.' : 'Add a new batch to start scheduling student classes.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Card Grid */}
            <div className="grid grid-cols-1 gap-6">
              {paginatedBatches.map((batch, idx) => {
                const br = branches.find(b => b.id === batch.branch_id);
                const branchName = br?.name || 'All Branches';
                const levelObj = levels.find(l => l.name?.toLowerCase() === batch.level?.toLowerCase());
                const levelShortId = levelObj ? levelObj.id.split('-')[0] : '—';
                const batchIndex = (currentPage - 1) * rowsPerPage + idx + 1;

                const getBillingModeLabel = (mode?: string) => {
                  if (!mode) return 'RECURRING';
                  if (mode === 'MONTHLY_FLAT') return 'MONTHLY';
                  if (mode === 'RECURRING_SESSIONS') return 'RECURRING';
                  if (mode === 'PER_SESSION') return 'PER SESSION';
                  return mode;
                };

                const formattedPrice = new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  minimumFractionDigits: 2
                }).format(batch.session_charge || 0);

                return (
                  <div
                    key={batch.id}
                    className="bg-white rounded-3xl border border-slate-100 p-6 shadow-md shadow-slate-100/50 hover:shadow-lg transition-all"
                  >
                    {/* Card Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black bg-purple-50 text-purple-700 border border-purple-200 inline-block uppercase tracking-wider">
                          Batch #{batchIndex}
                        </span>
                        <h2 className="text-xl font-bold text-slate-800 tracking-tight mt-2">
                          {batch.name}
                        </h2>
                      </div>
                      
                      {/* Action buttons */}
                      <div className="flex items-center gap-2">
                        {(role === 'Admin' || role === 'Owner') && (
                          <button
                            onClick={() => navigate(`/batches/${batch.id}/edit`)}
                            className="px-4 py-2 bg-[#0284c7] hover:bg-[#0284c7]/90 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-sm shadow-sky-500/10 active:scale-95 cursor-pointer"
                            title="Edit Batch"
                          >
                            <Edit size={12} /> Edit
                          </button>
                        )}
                        <button
                          onClick={() => navigate(`/sessions?batch_id=${batch.id}`)}
                          className="px-4 py-2 bg-[#7c3aed] hover:bg-[#7c3aed]/90 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-sm shadow-purple-500/10 active:scale-95 cursor-pointer"
                          title="Manage Sessions"
                        >
                          <Plus size={12} /> Sessions
                        </button>
                        {(role === 'Admin' || role === 'Owner') && (
                          <button
                            onClick={() => handleToggleBatch(batch)}
                            className={cn(
                              "px-4 py-2 font-extrabold text-[10px] uppercase tracking-wider rounded-xl flex items-center gap-1.5 transition-all shadow-sm text-white cursor-pointer active:scale-95",
                              batch.is_active 
                                ? "bg-[#f97316] hover:bg-[#f97316]/90 shadow-orange-500/10" 
                                : "bg-[#10b981] hover:bg-[#10b981]/90 shadow-green-500/10"
                            )}
                            title={batch.is_active ? 'Close Batch' : 'Open Batch'}
                          >
                            <Archive size={12} /> {batch.is_active ? 'Archive' : 'Activate'}
                          </button>
                        )}
                        <button
                          onClick={() => { setExportBatch({ id: batch.id, name: batch.name }); setIsExportModalOpen(true); }}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-all cursor-pointer"
                          title="Download Attendance Report"
                        >
                          <Download size={12} />
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-100/80 my-5" />

                    {/* Card Body */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* Column 1: LEVEL and BRANCH */}
                      <div className="space-y-4">
                        <div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                            <Shield size={12} className="text-slate-400" />
                            Level
                          </div>
                          <p className="text-sm font-bold text-slate-800 mt-1">{batch.level || '—'}</p>
                          <p className="text-[10px] text-slate-400 font-semibold mt-0.5 uppercase tracking-wide">ID: {levelShortId}</p>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                            <Building2 size={12} className="text-slate-400" />
                            Branch
                          </div>
                          <p className="text-sm font-bold text-slate-800 mt-1">{branchName}</p>
                        </div>
                      </div>

                      {/* Column 2: SCHEDULE */}
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Calendar size={12} className="text-slate-400" />
                          Schedule
                        </div>
                        
                        <span className="text-[10px] text-slate-400 font-bold mt-2 block uppercase tracking-wide">Session Days</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(batch.days || []).map(day => (
                            <span key={day} className="px-2 py-0.5 bg-blue-50 text-blue-600 border border-blue-150 rounded-md text-[10px] font-bold uppercase tracking-wider">
                              {day.slice(0, 3)}
                            </span>
                          ))}
                        </div>

                        <span className="text-[10px] text-slate-400 font-bold mt-3 block uppercase tracking-wide">Session Time</span>
                        <p className="text-sm font-bold text-slate-800 mt-1">{batch.time_slot || 'ASYNC'}</p>
                      </div>

                      {/* Column 3: CHARGES */}
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Wallet size={12} className="text-slate-400" />
                          Charges
                        </div>
                        <p className="text-sm font-bold text-slate-800 mt-1.5 uppercase">{getBillingModeLabel(batch.billing_charges_mode)}</p>
                        <p className="text-lg font-black text-[#7c3aed] mt-1">{formattedPrice}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls Bar */}
            <div className="px-6 py-4 bg-white border border-slate-100 shadow-sm rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Left count info */}
              <div className="text-sm font-semibold text-slate-500 text-center md:text-left">
                Showing {sortedBatches.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{' '}
                {Math.min(currentPage * rowsPerPage, sortedBatches.length)} of {sortedBatches.length} results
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
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-primary transition-all font-semibold cursor-pointer"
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
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-400 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold flex items-center justify-center cursor-pointer"
                  title="First Page"
                >
                  <ChevronsLeft size={14} />
                </button>

                {/* Prev page button */}
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold cursor-pointer"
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
                  className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold cursor-pointer"
                >
                  Next
                </button>

                {/* Last page button */}
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-400 disabled:opacity-40 transition-all shadow-sm disabled:cursor-not-allowed font-semibold flex items-center justify-center cursor-pointer"
                  title="Last Page"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Export Attendance Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300 overflow-hidden">
            <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold tracking-tight uppercase italic">Export Attendance</h3>
                <p className="text-[10px] text-slate-400 font-bold tracking-[0.2em] uppercase mt-0.5">{exportBatch?.name}</p>
              </div>
              <button onClick={() => setIsExportModalOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"><XCircle size={22} /></button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Start Date</label>
                  <input type="date" value={exportRange.start} onChange={e => setExportRange(prev => ({ ...prev, start: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all cursor-pointer" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">End Date</label>
                  <input type="date" value={exportRange.end} onChange={e => setExportRange(prev => ({ ...prev, end: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all cursor-pointer" />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 italic">Leave dates empty to export all records.</p>
              <button 
                onClick={handleExportAttendance}
                disabled={!!exporting}
                className="w-full py-4 bg-blue-600 text-white font-bold text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {exporting ? 'Generating...' : 'Download Excel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BatchesPage;
