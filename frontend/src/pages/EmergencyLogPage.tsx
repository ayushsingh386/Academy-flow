import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import {
  AlertTriangle, Plus, CheckCircle, Clock, Loader2,
  X, RefreshCw, Shield, MoreVertical
} from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface EmergencyLog {
  id: string;
  type: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'open' | 'in_progress' | 'resolved';
  affected_entity?: string;
  resolution_notes?: string;
  created_at: string;
  resolved_at?: string;
}

const TYPE_OPTIONS = [
  { value: 'URGENT_LEAVE',       label: '🏃 Urgent Leave',         color: 'text-orange-700 bg-orange-50 border-orange-200' },
  { value: 'NETWORK_ISSUE',      label: '📡 Network / Tech Issue',  color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { value: 'PARENT_COMPLAINT',   label: '👨‍👩‍👧 Parent Complaint',      color: 'text-red-700 bg-red-50 border-red-200' },
  { value: 'REPLACEMENT_NEEDED', label: '🔄 Replacement Needed',    color: 'text-purple-700 bg-purple-50 border-purple-200' },
  { value: 'OTHER',              label: '⚠️ Other Emergency',       color: 'text-gray-700 bg-gray-50 border-gray-200' },
];

const PRIORITY_CONFIG: Record<'High' | 'Medium' | 'Low', { badge: string; dot: string }> = {
  High:   { badge: 'bg-red-100 text-red-700 border-red-200',       dot: 'bg-red-500' },
  Medium: { badge: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  Low:    { badge: 'bg-slate-100 text-slate-500 border-slate-200', dot: 'bg-slate-400' },
};

const STATUS_CONFIG: Record<'open' | 'in_progress' | 'resolved', { label: string; badge: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = {
  open:        { label: 'Open',        badge: 'bg-red-100 text-red-700',     icon: AlertTriangle },
  in_progress: { label: 'In Progress', badge: 'bg-amber-100 text-amber-700', icon: Clock },
  resolved:    { label: 'Resolved',    badge: 'bg-green-100 text-green-700', icon: CheckCircle },
};

const LogModal: React.FC<{
  isOpen: boolean; onClose: () => void; onSuccess: () => void;
}> = ({ isOpen, onClose, onSuccess }) => {
  const [form, setForm] = useState({ type: '', description: '', priority: 'Medium', affected_entity: '' });
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!form.type || !form.description) { toast('Type and description are required', 'error'); return; }
    setLoading(true);
    
    try {
      await fetchWithAuth('/emergency-logs', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      onSuccess();
      onClose();
      setForm({ type: '', description: '', priority: 'Medium', affected_entity: '' });
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Action failed', 'error');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-8 py-6 bg-slate-900 text-white shrink-0">
          <h3 className="text-xl font-bold tracking-tight uppercase italic flex items-center gap-3">
            <AlertTriangle size={20} className="text-red-500" /> Log Emergency
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={22} /></button>
        </div>
        <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1 bg-white" data-lenis-prevent>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Emergency Type *</label>
            <div className="grid grid-cols-1 gap-2">
              {TYPE_OPTIONS.map(opt => (
                <button key={opt.value}
                  onClick={() => setForm(p => ({ ...p, type: opt.value }))}
                  className={`text-left px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${
                    form.type === opt.value ? opt.color + ' border-current' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Priority</label>
            <div className="flex gap-2">
              {(['High', 'Medium', 'Low'] as const).map(p => (
                <button key={p}
                  onClick={() => setForm(prev => ({ ...prev, priority: p }))}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${
                    form.priority === p ? PRIORITY_CONFIG[p].badge + ' border-current' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Affected Entity (optional)</label>
            <input type="text" placeholder="e.g. Coach Rahul, Batch A, Parent Sharma..."
              className="w-full p-3 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-red-400"
              value={form.affected_entity}
              onChange={e => setForm(p => ({ ...p, affected_entity: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2">Description *</label>
            <textarea rows={4} placeholder="Describe the emergency in detail..."
              className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none outline-none focus:ring-2 focus:ring-red-400"
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="flex gap-4 pt-4 shrink-0">
            <button onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition-all">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={loading}
              className="flex-2 py-4 bg-red-600 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-3 shadow-xl shadow-red-500/20 transition-all">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Shield size={16} />}
              {loading ? 'Logging...' : 'Confirm Emergency'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const DetailsModal: React.FC<{
  log: EmergencyLog | null; onClose: () => void;
}> = ({ log, onClose }) => {
  if (!log) return null;

  const statusCfg = STATUS_CONFIG[log.status];
  const priorityCfg = PRIORITY_CONFIG[log.priority];
  const typeLabel = TYPE_OPTIONS.find(t => t.value === log.type)?.label || log.type;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-8 py-6 bg-slate-900 text-white shrink-0">
          <h3 className="text-xl font-bold tracking-tight uppercase italic">Emergency Details</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={22} /></button>
        </div>
        <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1 bg-white" data-lenis-prevent>
          <div className="flex justify-between items-start">
            <div>
              <span className={cn('px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border mb-2 inline-block', statusCfg.badge)}>
                {statusCfg.label}
              </span>
              <h4 className="text-lg font-bold text-slate-900">{typeLabel}</h4>
            </div>
            <div className={cn('px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border', priorityCfg.badge)}>
              {log.priority} Priority
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Description</label>
              <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-100">{log.description}</p>
            </div>

            {log.affected_entity && (
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Affected Entity</label>
                <p className="text-sm font-bold text-slate-700">{log.affected_entity}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Logged At</label>
                <p className="text-sm font-bold text-slate-700">{format(new Date(log.created_at), 'dd MMM yyyy, HH:mm')}</p>
              </div>
              {log.resolved_at && (
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Resolved At</label>
                  <p className="text-sm font-bold text-slate-700">{format(new Date(log.resolved_at), 'dd MMM yyyy, HH:mm')}</p>
                </div>
              )}
            </div>

            {log.resolution_notes && (
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Resolution Notes</label>
                <p className="text-sm text-emerald-700 bg-emerald-50 p-4 rounded-2xl border border-emerald-100">{log.resolution_notes}</p>
              </div>
            )}
          </div>

          <button onClick={onClose} className="w-full py-4 bg-slate-900 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20">
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};

const ResolveModal: React.FC<{
  log: EmergencyLog | null; onClose: () => void; onSuccess: () => void;
}> = ({ log, onClose, onSuccess }) => {
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'in_progress' | 'resolved'>('resolved');
  const [loading, setLoading] = useState(false);

  if (!log) return null;

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await fetchWithAuth(`/emergency-logs/${log.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolution_notes: notes })
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error('[EmergencyLog] Update failed:', err);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-8 py-6 bg-slate-900 text-white shrink-0">
          <h3 className="text-xl font-bold tracking-tight uppercase italic">Update Emergency</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={22} /></button>
        </div>
        <div className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1 bg-white" data-lenis-prevent>
          <div className="p-4 bg-slate-50 rounded-xl">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">{log.type.replace('_', ' ')}</p>
            <p className="text-sm text-slate-700">{log.description}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setStatus('in_progress')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${status === 'in_progress' ? 'bg-amber-50 text-amber-700 border-amber-300' : 'border-gray-200 text-gray-500'}`}>
              In Progress
            </button>
            <button onClick={() => setStatus('resolved')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${status === 'resolved' ? 'bg-green-50 text-green-700 border-green-300' : 'border-gray-200 text-gray-500'}`}>
              Resolved
            </button>
          </div>
          <textarea rows={3} placeholder="Resolution notes..."
            className="w-full p-3 border border-gray-200 rounded-xl text-sm resize-none outline-none"
            value={notes} onChange={e => setNotes(e.target.value)}
          />
          <div className="flex gap-4 pt-4 shrink-0">
            <button onClick={onClose} className="flex-1 py-4 bg-white border border-slate-200 rounded-2xl text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition-all">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={loading}
              className="flex-2 py-4 bg-blue-600 text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-3 shadow-xl shadow-blue-500/20 transition-all">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
              {loading ? 'Saving...' : 'Update Status'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const EmergencyLogPage: React.FC = () => {
  const { academy } = useAuth();
  const [logs, setLogs] = useState<EmergencyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [resolving, setResolving] = useState<EmergencyLog | null>(null);
  const [viewing, setViewing] = useState<EmergencyLog | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchWithAuth('/emergency-logs');
      setLogs(data || []);
    } catch { setLogs([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (academy) load(); }, [academy, load]);

  const filtered = filter === 'all' ? logs : logs.filter(l => l.status === filter);
  const openCount = logs.filter(l => l.status === 'open').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-50/30 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Shield size={24} className="text-rose-600" />
            Emergency Log
            {openCount > 0 && (
              <span className="bg-rose-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-lg animate-pulse uppercase tracking-widest">
                {openCount} Active
              </span>
            )}
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9 italic uppercase tracking-widest">Incident management & resolution</p>
        </div>
        <div className="flex items-center gap-3 relative">
          <button onClick={load} className="p-2.5 bg-white border border-slate-100 text-slate-400 hover:text-rose-600 rounded-xl shadow-sm transition-all hover:bg-rose-50">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setIsLogOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group">
            <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
            Log Emergency
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 bg-slate-50 p-1.5 rounded-2xl w-fit border border-slate-100">
        {(['all', 'open', 'in_progress', 'resolved'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn(
              "px-5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
              filter === f ? 'bg-white text-slate-900 shadow-sm border border-slate-100' : 'text-slate-400 hover:text-slate-600'
            )}>
            {f}
          </button>
        ))}
      </div>

      {/* Main Content Table */}
      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden relative">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Emergency Info</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic text-center">Priority</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic text-center">Status</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Affected</th>
                <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest italic text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={5} className="px-8 py-8"><div className="h-10 bg-slate-50 rounded-2xl w-full" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <Shield size={48} className="mx-auto mb-4 text-slate-100" />
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">No Emergencies Found</p>
                  </td>
                </tr>
              ) : (
                filtered.map((log) => {
                  const priorityCfg = PRIORITY_CONFIG[log.priority];
                  const statusCfg = STATUS_CONFIG[log.status];
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/50 transition-all group">
                      <td className="px-8 py-5">
                        <div className="flex flex-col gap-1">
                          <span className="text-sm font-semibold text-slate-900 line-clamp-1">{log.description}</span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                            {format(new Date(log.created_at), 'dd MMM, HH:mm')} • {log.type.replace('_', ' ')}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex justify-center">
                          <span className={cn('px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest border', priorityCfg.badge)}>
                            {log.priority}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex justify-center">
                          <span className={cn('px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest border', statusCfg.badge)}>
                            {statusCfg.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <span className="text-xs font-semibold text-slate-600">{log.affected_entity || 'N/A'}</span>
                      </td>
                      <td className="px-8 py-5 text-right relative">
                        <button 
                          onClick={() => setActiveMenu(activeMenu === log.id ? null : log.id)}
                          className="p-2.5 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                        >
                          <MoreVertical size={18} />
                        </button>
                        {activeMenu === log.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                            <div className="absolute right-8 top-12 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                              <button onClick={() => { setViewing(log); setActiveMenu(null); }}
                                className="w-full px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                <Shield size={14} /> Full Details
                              </button>
                              {log.status !== 'resolved' && (
                                <button onClick={() => { setResolving(log); setActiveMenu(null); }}
                                  className="w-full px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors">
                                  <CheckCircle size={14} /> Resolve Case
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <LogModal isOpen={isLogOpen} onClose={() => setIsLogOpen(false)} onSuccess={load} />
      <ResolveModal log={resolving} onClose={() => setResolving(null)} onSuccess={load} />
      <DetailsModal log={viewing} onClose={() => setViewing(null)} />
    </div>
  );
};

export default EmergencyLogPage;
