import React, { useState } from 'react';
import { KanbanBoard } from '../components/KanbanBoard';
import AddLeadModal from '../components/AddLeadModal';
import ImportLeadsModal from '../components/ImportLeadsModal';
import ScrapeLeadsModal from '../components/ScrapeLeadsModal';
import { Plus, Users, Search, AlertCircle, RefreshCcw, Upload } from 'lucide-react';
import { useLeads } from '../hooks/useLeads';

const LeadsPage: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isScrapeModalOpen, setIsScrapeModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const { leads, loading, error, refreshLeads } = useLeads();

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-700">
      {/* Page Header Area */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white p-6 md:p-8 rounded-ag border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
             <Users className="text-blue-600" size={24} />
             Lead Pipeline
          </h1>
          {!loading && !error && (
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1 ml-9">
              {leads.length} Active Leads
            </p>
          )}
        </div>
        
        <div className="flex items-center gap-3 relative">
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
      <div className="bg-white px-4 md:px-8 py-4 md:py-5 rounded-ag border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex bg-gray-50 p-1 rounded-2xl w-full md:w-fit border border-gray-100 overflow-x-auto scrollbar-hide">
           {(['all', 'active', 'inactive', 'cold'] as const).map(f => (
              <button 
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`
                  flex-1 md:flex-none px-4 md:px-5 py-2 md:py-2.5 text-[10px] font-bold rounded-xl transition-all tracking-widest uppercase whitespace-nowrap
                  ${statusFilter === f 
                    ? 'bg-white text-blue-600 shadow-md shadow-blue-500/5 border border-gray-100 translate-y-[-1px]' 
                    : 'text-gray-400 hover:text-gray-600'
                  }
                `}
              >
                {f}
              </button>
           ))}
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
      <div className="flex-1 overflow-x-auto pt-8 px-4 w-full relative flex flex-col items-center scrollbar-hide" data-lenis-prevent>
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
            <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Loading records...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full text-center max-w-md animate-in fade-in zoom-in duration-300">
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
             <img 
               src="/illustrations/empty-leads.png" 
               alt="No Inquiries" 
               className="w-64 h-64 object-contain opacity-80"
             />
             <div className="text-center -mt-4">
               <h3 className="text-xl font-bold text-slate-900 uppercase tracking-tight mb-2">No inquiries yet</h3>
               <p className="text-[11px] font-medium text-slate-400 mb-8 leading-relaxed max-w-[300px]">There are no new inquiries right now. Add your first inquiry to start tracking.</p>
               <button 
                 onClick={() => setIsAddModalOpen(true)}
                 className="px-8 py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-xl shadow-blue-900/20 hover:bg-blue-700 transition-all active:scale-95"
               >
                 Add First Lead
               </button>
             </div>
          </div>
        ) : (
          <KanbanBoard statusFilter={statusFilter} searchTerm={searchTerm} />
        )}
      </div>

      <AddLeadModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} />
      <ImportLeadsModal isOpen={isImportModalOpen} onClose={() => setIsImportModalOpen(false)} />
      <ScrapeLeadsModal isOpen={isScrapeModalOpen} onClose={() => setIsScrapeModalOpen(false)} />
    </div>
  );
};

export default LeadsPage;
