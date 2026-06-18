import React, { useState } from 'react';
import { LeadsListView } from '../components/LeadsListView';
import AddLeadModal from '../components/AddLeadModal';
import ImportLeadsModal from '../components/ImportLeadsModal';
import ScrapeLeadsModal from '../components/ScrapeLeadsModal';
import { Plus, Users, Search, AlertCircle, RefreshCcw, Upload, Filter, DownloadCloud, CheckSquare, Square } from 'lucide-react';
import { useLeads } from '../hooks/useLeads';
import { STAGES } from '../types';
import { ImageWithLoader } from '../components/ImageWithLoader';


const LeadsPage: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isScrapeModalOpen, setIsScrapeModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const { leads, loading, error, refreshLeads, syncGoogleSheets } = useLeads();
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = async () => {
    setIsSyncing(true);
    await syncGoogleSheets();
    setIsSyncing(false);
  };

  const toggleFilter = (stageId: string) => {
    setStatusFilter(prev => 
      prev.includes(stageId) 
        ? prev.filter(id => id !== stageId)
        : [...prev, stageId]
    );
  };

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700 h-full flex flex-col">
      {/* Page Header Area */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 md:p-8 rounded-ag border border-slate-100 shadow-sm relative overflow-hidden shrink-0">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
             <Users className="text-blue-600" size={24} />
             Lead Pipeline
          </h1>
          {!loading && !error && (
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1 ml-9">
              {leads.length} Total Leads
            </p>
          )}
        </div>
        
        <div className="flex items-center gap-3 relative">
          <button 
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-emerald-700 transition-all shadow-lg active:scale-95 group disabled:opacity-50"
          >
            <DownloadCloud size={14} className={`mr-2 ${isSyncing ? 'animate-bounce' : ''}`} /> 
            {isSyncing ? 'Syncing...' : 'Sync Sheet'}
          </button>
          <button 
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 group"
          >
            <Upload size={14} className="mr-2" /> 
            Import CSV
          </button>
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group"
          >
            <Plus size={14} className="mr-2 group-hover:rotate-90 transition-transform" /> 
            Add New Inquiry
          </button>
          <button 
            onClick={refreshLeads}
            className="p-2.5 bg-slate-50 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all shadow-inner group border border-slate-100"
          >
            <RefreshCcw size={14} className="group-hover:rotate-180 transition-transform" />
          </button>
        </div>
      </div>

    {/* Control Bar: Search & Status Filters */}
      <div className="bg-white px-4 md:px-8 py-4 md:py-5 rounded-ag border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div className="relative">
          <button 
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className="flex items-center gap-2 px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-[11px] font-bold uppercase tracking-widest text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <Filter size={16} />
            Filter States {statusFilter.length > 0 && `(${statusFilter.length})`}
          </button>
          
          {isFilterOpen && (
            <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-100 p-2 z-10 flex flex-col gap-1">
              {STAGES.map(stage => (
                <button
                  key={stage.id}
                  onClick={() => toggleFilter(stage.id)}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 rounded-lg w-full text-left transition-colors text-sm font-medium text-gray-700"
                >
                  {statusFilter.includes(stage.id) ? (
                    <CheckSquare size={16} className="text-blue-600" />
                  ) : (
                    <Square size={16} className="text-gray-400" />
                  )}
                  {stage.title}
                </button>
              ))}
              <div className="border-t border-gray-100 mt-2 pt-2">
                <button 
                  onClick={() => setStatusFilter([])}
                  className="w-full px-3 py-2 text-xs font-bold text-gray-500 hover:text-gray-800 uppercase tracking-widest text-center"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 max-w-full md:max-w-md relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search leads by name or contact..." 
            className="w-full pl-12 pr-6 py-3 md:py-3.5 bg-gray-50/50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all font-bold text-sm outline-none placeholder:font-medium placeholder:text-gray-300"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden w-full relative flex flex-col" data-lenis-prevent>
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 mt-12">
            <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Loading records...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full mt-12 text-center max-w-md animate-in fade-in zoom-in duration-300 mx-auto">
             <div className="p-4 bg-red-50 text-red-600 rounded-3xl mb-4 border border-red-100">
                <AlertCircle size={40} />
             </div>
             <h3 className="text-xl font-bold text-gray-900 mb-2">Connection Error</h3>
             <p className="text-gray-500 font-medium mb-6">{error}</p>
             <button 
               onClick={refreshLeads}
               className="flex items-center px-6 py-3 bg-white border border-gray-200 text-gray-900 rounded-2xl font-bold text-sm shadow-sm hover:bg-gray-50 transition-all active:scale-95"
             >
                <RefreshCcw size={18} className="mr-2" /> Try Again
             </button>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
             <ImageWithLoader
               src="/illustrations/empty-leads.png"
               alt="No Inquiries"
               className="w-64 h-64 object-contain opacity-80"
               containerClassName="w-64 h-64 mx-auto"
               spinnerClassName="text-blue-600 w-8 h-8"
               fallbackTemplate={<div className="w-64 h-64 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-300"><Users size={40} /></div>}
             />
             <div className="text-center -mt-4">
               <h3 className="text-xl font-bold text-slate-900 uppercase tracking-tight mb-2">No inquiries yet</h3>
               <p className="text-[11px] font-medium text-slate-400 mb-8 leading-relaxed max-w-[300px] mx-auto">There are no new inquiries right now. Add your first inquiry to start tracking or sync from Sheets.</p>
               <div className="flex gap-4 justify-center">
                 <button 
                   onClick={() => setIsAddModalOpen(true)}
                   className="px-8 py-3.5 bg-slate-900 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-xl hover:bg-slate-800 transition-all active:scale-95"
                 >
                   Add First Lead
                 </button>
                 <button 
                   onClick={handleSync}
                   className="px-8 py-3.5 bg-emerald-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-xl hover:bg-emerald-700 transition-all active:scale-95 flex items-center"
                 >
                   <DownloadCloud size={14} className="mr-2" />
                   Sync Sheets
                 </button>
               </div>
             </div>
          </div>
        ) : (
          <LeadsListView statusFilter={statusFilter} searchTerm={searchTerm} onToggleFilter={toggleFilter} />
        )}
      </div>

      <AddLeadModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
      <ImportLeadsModal isOpen={isImportModalOpen} onClose={() => setIsImportModalOpen(false)} />
      <ScrapeLeadsModal isOpen={isScrapeModalOpen} onClose={() => setIsScrapeModalOpen(false)} />
    </div>
  );
};

export default LeadsPage;
