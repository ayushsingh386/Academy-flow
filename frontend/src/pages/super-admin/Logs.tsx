import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Terminal, 
  CheckCircle, 
  Clock,
  Download,
  Loader2,
  Database,
  Activity,
  History
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';

interface LogEntry {
  id: string;
  created_at: string;
  log_type: string;
  message: string;
}

const Logs: React.FC = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const data = await fetchWithAuth('/superadmin/logs');
      setLogs(data);
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter(log => 
    log.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.log_type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            System Audit Trail
          </h1>
          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">Immutable record of platform events</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-5 py-2.5 text-[11px] font-black uppercase tracking-widest text-slate-600 bg-white border border-slate-100 rounded-2xl hover:bg-slate-50 hover:shadow-sm transition-all">
            <Download size={14} />
            Export Audit
          </button>
          <button className="flex items-center gap-2 px-5 py-2.5 text-[11px] font-black uppercase tracking-widest text-white bg-slate-900 rounded-2xl hover:bg-slate-800 shadow-lg shadow-slate-900/10 transition-all">
            <Database size={14} />
            Storage Analysis
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-[32px] border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-4">
        <div className="flex-1 w-full relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text"
            placeholder="Search events by context or type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-50/50 border-none rounded-2xl text-sm font-medium focus:ring-4 focus:ring-indigo-500/5 transition-all"
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest text-slate-500 bg-slate-50/50 hover:bg-slate-100 rounded-2xl transition-all">
            <Filter size={14} />
            All Events
          </button>
          <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest text-slate-500 bg-slate-50/50 hover:bg-slate-100 rounded-2xl transition-all">
            <Clock size={14} />
            Last 24h
          </button>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="relative">
        {/* Timeline Path */}
        <div className="absolute left-[27px] top-4 bottom-4 w-0.5 bg-slate-100" />

        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-[32px] p-12 text-center border border-slate-100">
              <Loader2 className="w-10 h-10 animate-spin text-indigo-500 mx-auto mb-4" />
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Compiling audit data...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="bg-white rounded-[32px] p-12 text-center border border-slate-100">
              <Activity className="w-10 h-10 text-slate-200 mx-auto mb-4" />
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">No matching logs found</p>
            </div>
          ) : filteredLogs.map((log) => (
            <div key={log.id} className="group relative pl-16 transition-all duration-300">
              {/* Timeline Node */}
              <div className={`absolute left-4 top-4 w-6 h-6 rounded-full border-4 border-white shadow-sm z-10 transition-transform duration-300 group-hover:scale-125 ${
                log.log_type.includes('SECURITY') ? 'bg-red-500' :
                log.log_type.includes('SYSTEM') ? 'bg-indigo-500' :
                'bg-slate-400'
              }`} />

              {/* Log Card */}
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm group-hover:shadow-xl transition-all duration-500">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                        log.log_type === 'SYSTEM_BROADCAST' 
                          ? 'bg-blue-50 text-blue-700' 
                          : log.log_type === 'SECURITY'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}>
                        {log.log_type.replace('_', ' ')}
                      </span>
                      <span className="w-1 h-1 bg-slate-200 rounded-full" />
                      <div className="flex items-center gap-1 text-slate-400">
                        <Clock size={10} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                      {log.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-50">
                    <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-xl">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Executed</span>
                    </div>
                    <button className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
                      <Terminal size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Logs;

