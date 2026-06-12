import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { 
  BookOpen, Clock, XCircle, Plus, 
  Trash2, ToggleLeft, ToggleRight, Edit,
  MoreVertical, 
  ChevronRight, Download, Loader2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';

interface Coach { id: string; name: string; email?: string; }
interface Batch {
  id: string; name: string; level: string; time_slot: string;
  capacity: number; coach_id: string; is_active: boolean; coaches?: Coach;
  mode: 'ONLINE' | 'OFFLINE'; is_trial: boolean;
  days: string[];
  student_count?: number;
}


// ═══════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════

const BatchesPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, academy, user } = useAuth();
  const [filterMode, setFilterMode] = useState<'my' | 'all'>(role === 'Coach' ? 'my' : 'all');
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const { toast } = useToast();
  
  const [dayFilter, setDayFilter] = useState<string>('All');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportRange, setExportRange] = useState<{start: string, end: string}>({ start: '', end: '' });
  const [exportBatch, setExportBatch] = useState<{id: string, name: string} | null>(null);

  const loadBatches = useCallback(async () => {
    if (!academy) return;
    try {
      setLoading(true); 
      const data: Batch[] = await fetchWithAuth('/batches');
      setBatches(data || []);
    } catch (err: unknown) { toast(err instanceof Error ? err.message : 'Batch load failed', 'error'); }
    finally { setLoading(false); }
  }, [academy, toast]);

  useEffect(() => { if (academy) { loadBatches(); } }, [academy, loadBatches]);

  const notify = (msg: string) => { toast(msg, 'success');   };
  const fail = (msg: string) => { toast(msg, 'error'); };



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
      
      toast('Attendance report downloaded', 'success');
      setIsExportModalOpen(false);
      setExportBatch(null);
      setActiveMenu(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export attendance';
      fail(msg);
    } finally {
      setExporting(null);
    }
  };



  const handleToggleBatch = async (batch: Batch) => {
    try {
      await fetchWithAuth(`/batches/${batch.id}/toggle`, { method: 'PATCH' });
      notify(`Class status updated`);
      loadBatches();
      setActiveMenu(null);
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };

  const handleDeleteBatch = async (batch: Batch) => {
    if (!confirm(`Delete this batch permanently?`)) return;
    try {
      await fetchWithAuth(`/batches/${batch.id}`, { method: 'DELETE' });
      notify('Batch deleted');
      loadBatches();
      setActiveMenu(null);
    } catch (err: unknown) { fail(err instanceof Error ? err.message : 'Operation failed'); }
  };





  const filteredBatches = batches.filter(b => {
    let matchesMode = true;
    if (filterMode === 'my' && user?.email) {
      matchesMode = b.coaches?.email === user.email;
    }
    
    let matchesDay = true;
    if (dayFilter !== 'All') {
      if (dayFilter === 'Weekend') matchesDay = (b.days || []).includes('Saturday') || (b.days || []).includes('Sunday');
      else matchesDay = (b.days || []).includes(dayFilter);
    }
    
    return matchesMode && matchesDay;
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700 pb-12">
      {/* Premium Header */}
      <header className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-lg shadow-md">
              <BookOpen size={20} strokeWidth={2.5} />
            </div>
            Batches Directory
          </h1>
          {!loading && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border border-blue-100 bg-blue-50 text-blue-600">
              {batches.length} Total
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {(role === 'Admin' || role === 'Owner') && (
            <div className="flex bg-slate-100 p-0.5 rounded-lg mr-1">
              <button onClick={() => setFilterMode('my')} className={cn("px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest transition-all", filterMode === 'my' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>My</button>
              <button onClick={() => setFilterMode('all')} className={cn("px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest transition-all", filterMode === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700')}>All</button>
            </div>
          )}
          {(role === 'Owner' || role === 'Admin') && (
            <button onClick={() => navigate('/batches/add')}
              className="flex items-center gap-2 px-4 py-2 text-xs bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-all shadow-md">
              <Plus size={14} /> 
              New Batch
            </button>
          )}
        </div>
      </header>

      {/* Main Container for List Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm relative z-10 overflow-hidden flex flex-col">
        {/* Compact Control Bar: Search and Filters */}
        <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex bg-slate-200/50 p-1 rounded-lg w-full sm:w-auto overflow-x-auto scrollbar-hide">
            {['All', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(f => (
              <button 
                key={f}
                onClick={() => setDayFilter(f)}
                className={cn(
                  "px-3 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider transition-all flex-1 sm:flex-none text-center whitespace-nowrap",
                  dayFilter === f ? "bg-white text-blue-600 shadow-sm border border-slate-100" : "text-slate-500 hover:text-slate-700"
                )}
              >
                {f.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2 hidden lg:block">
            {filteredBatches.length} batch{filteredBatches.length !== 1 ? 'es' : ''} filtered
          </div>
        </div>

        {/* Cards Grid Layout */}
        <div className="p-6 bg-slate-50/30 min-h-[300px]" data-lenis-prevent>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="animate-pulse bg-white border border-slate-100 rounded-3xl p-6 space-y-4 shadow-sm">
                  <div className="flex justify-between items-center">
                    <div className="h-6 bg-slate-100 rounded-lg w-20" />
                    <div className="h-6 bg-slate-100 rounded-lg w-16" />
                  </div>
                  <div className="h-6 bg-slate-100 rounded-lg w-40" />
                  <div className="h-4 bg-slate-100 rounded-lg w-32" />
                  <div className="h-8 bg-slate-100 rounded-xl w-full" />
                </div>
              ))}
            </div>
          ) : filteredBatches.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-3xl border border-slate-200">
              <div className="inline-flex items-center justify-center w-12 h-12 mb-3 rounded-full bg-slate-50">
                <BookOpen size={20} className="text-slate-300" />
              </div>
              <p className="text-sm font-semibold text-slate-900">No Batches Found</p>
              <p className="text-xs text-slate-500 mt-1">Add a new batch to start scheduling classes.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBatches.map((batch) => {
                const isOnline = batch.mode === 'ONLINE';
                const currentCount = batch.student_count || 0;
                const capacity = batch.capacity || 10;
                const fillPercent = Math.min(100, Math.round((currentCount / capacity) * 100));

                return (
                  <div 
                    key={batch.id} 
                    className={cn(
                      "bg-white border border-slate-200 rounded-[2rem] p-6 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all duration-200 flex flex-col justify-between relative overflow-hidden group",
                      !batch.is_active && "opacity-75 bg-slate-50/50"
                    )}
                  >
                    <div>
                      {/* Top Badges & Actions Menu */}
                      <div className="flex justify-between items-start mb-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border",
                          isOnline 
                            ? "bg-blue-50 text-blue-600 border-blue-100" 
                            : "bg-indigo-50 text-indigo-600 border-indigo-100"
                        )}>
                          {batch.mode || 'ONLINE'}
                        </span>
                        
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-150 text-slate-600 text-[9px] font-bold uppercase tracking-widest">
                            {batch.level}
                          </span>
                          
                          <div className="relative">
                            <button 
                              onClick={(e) => { e.stopPropagation(); setActiveMenu(activeMenu === batch.id ? null : batch.id); }}
                              className="p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-50 border border-slate-100 rounded-md transition-all"
                            >
                              <MoreVertical size={14} />
                            </button>

                            {activeMenu === batch.id && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setActiveMenu(null); }} />
                                <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left">
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); navigate(`/batches/${batch.id}`); setActiveMenu(null); }}
                                    className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                                  >
                                    <ChevronRight size={13} className="text-slate-400" />
                                    View Students
                                  </button>
                                  {(role === 'Admin' || role === 'Owner') && (
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); navigate(`/batches/${batch.id}/edit`); setActiveMenu(null); }}
                                      className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                                    >
                                      <Edit size={13} className="text-slate-400" />
                                      Edit Batch
                                    </button>
                                  )}
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setExportBatch({id: batch.id, name: batch.name}); setIsExportModalOpen(true); setActiveMenu(null); }}
                                    className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                                  >
                                    <Download size={13} className="text-slate-400" />
                                    Download Report
                                  </button>
                                  {(role === 'Admin' || role === 'Owner') && (
                                    <>
                                      <div className="h-px bg-slate-100 my-1 mx-2" />
                                      <button 
                                        onClick={(e) => { e.stopPropagation(); handleToggleBatch(batch); }}
                                        className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-amber-600 hover:bg-amber-50 flex items-center gap-2 transition-colors"
                                      >
                                        {batch.is_active ? <ToggleRight size={13} /> : <ToggleLeft size={13} />}
                                        {batch.is_active ? 'Close Batch' : 'Open Batch'}
                                      </button>
                                    </>
                                  )}
                                  {(role === 'Admin' || role === 'Owner') && (
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); handleDeleteBatch(batch); }}
                                      className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                                    >
                                      <Trash2 size={13} />
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Batch Info */}
                      <div className="cursor-pointer" onClick={() => navigate(`/batches/${batch.id}`)}>
                        <h4 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">{batch.name}</h4>
                        
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-4">
                          <Clock size={12} className="text-blue-500 shrink-0" />
                          <span className="truncate">{batch.time_slot || 'ASYNC'} • {(batch.days || []).join(', ')}</span>
                        </div>
                        
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600 uppercase shrink-0">
                            {(batch.coaches?.name || 'TBD').charAt(0)}
                          </div>
                          <span className="text-xs font-bold text-slate-700 truncate">
                            {batch.coaches?.name || 'Not Assigned'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar (Enrolled capacity) */}
                    <div className="border-t border-slate-100 pt-4 mt-2">
                      <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase mb-1.5">
                        <span>Students</span>
                        <span>{currentCount} / {capacity}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            fillPercent >= 100 ? "bg-gradient-to-r from-red-500 to-rose-600" :
                            fillPercent >= 75 ? "bg-gradient-to-r from-amber-500 to-orange-500" :
                            "bg-gradient-to-r from-blue-500 to-indigo-600"
                          )}
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300 overflow-hidden">
            <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold tracking-tight uppercase italic">Export Attendance</h3>
                <p className="text-[10px] text-slate-400 font-bold tracking-[0.2em] uppercase mt-0.5">{exportBatch?.name}</p>
              </div>
              <button onClick={() => setIsExportModalOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
            </div>
            <div className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">Start Date</label>
                  <input type="date" value={exportRange.start} onChange={e => setExportRange(prev => ({ ...prev, start: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 block">End Date</label>
                  <input type="date" value={exportRange.end} onChange={e => setExportRange(prev => ({ ...prev, end: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all" />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 italic">Leave dates empty to export all records.</p>
              <button 
                onClick={handleExportAttendance}
                disabled={!!exporting}
                className="w-full py-4 bg-blue-600 text-white font-bold text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all flex items-center justify-center gap-3"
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
