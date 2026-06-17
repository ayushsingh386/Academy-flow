import React, { useState } from 'react';
import { useLeads } from '../hooks/useLeads';
import { STAGES, type LeadStage } from '../types';
import { 
  MessageSquare, MapPin, User, 
  AlertCircle, X, MoreVertical,
  Calendar, Trash2
} from 'lucide-react';
import { cn } from '../lib/utils';
import LeadProfileModal from './LeadProfileModal';
import { fetchWithAuth } from '../lib/api';

const STATUS_COLORS: Record<string, string> = {
  active:   'text-emerald-600 bg-emerald-50 border-emerald-100',
  inactive: 'text-amber-600 bg-amber-50 border-amber-100',
  cold:     'text-slate-500 bg-slate-50 border-slate-100'
};

const STATUS_DOTS: Record<string, string> = {
  active:   'bg-emerald-500',
  inactive: 'bg-amber-500',
  cold:     'bg-slate-400'
};

const STATUS_LABELS: Record<string, string> = {
  active:   'Active',
  inactive: 'Inactive',
  cold:     'Cold'
};

const Toast: React.FC<{ msg: string; type: 'warn' | 'error'; onClose: () => void }> = ({ msg, type, onClose }) => (
  <div className={`fixed bottom-6 right-6 z-[100] flex items-center gap-3 px-5 py-4 rounded-2xl shadow-2xl font-bold text-sm max-w-sm animate-in slide-in-from-bottom-4 duration-300 ${type === 'error' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'}`}>
    <AlertCircle size={18} />
    <span>{msg}</span>
    <button onClick={onClose} className="ml-2 hover:opacity-70"><X size={16} /></button>
  </div>
);

export const LeadTable: React.FC<{ statusFilter?: string; searchTerm?: string }> = ({
  statusFilter = 'all', searchTerm = ''
}) => {
  const { leads, updateLeadStage, updateLeadStatus, deleteLead } = useLeads();
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'warn' | 'error' } | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const showToast = (msg: string, type: 'warn' | 'error' = 'warn') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleStatusUpdate = async (leadId: string, status: string) => {
    try {
      await updateLeadStatus(leadId, status);
      setActiveMenu(null);
    } catch {
      showToast('Failed to update lead status', 'error');
    }
  };

  const handleStageUpdate = async (leadId: string, destStage: LeadStage) => {
    // ── Guard: DEMO_SCHEDULING → must have an active demo ──
    if (destStage === 'Demo Scheduling') {
      try {
        const demos: any[] = await fetchWithAuth(`/demos?lead_id=${leadId}`);
        const hasScheduled = (demos || []).some(d => d.status === 'SCHEDULED');
        if (!hasScheduled) {
          showToast('⚠ No demo scheduled. Go to Demo Management to schedule one.', 'warn');
          return;
        }
      } catch { /* proceed */ }
    }

    // ── Guard: DEMO_DONE_CLASS_LATER ──
    if (destStage === 'Demo Done - Class Later') {
      try {
        const demos: any[] = await fetchWithAuth(`/demos?lead_id=${leadId}`);
        const scheduled = (demos || []).find(d => d.status === 'SCHEDULED');
        if (scheduled) {
          const demoEndTime = new Date(scheduled.demo_time).getTime() + 30 * 60 * 1000;
          const now = new Date().getTime();
          if (now < demoEndTime) {
            showToast(`⏱ Demo hasn't finished yet. Wait a bit.`, 'warn');
            return;
          }
        }
      } catch { /* proceed */ }
    }

    try {
      await updateLeadStage(leadId, destStage);
      setActiveMenu(null);
    } catch {
      showToast('Failed to update stage', 'error');
    }
  };

  const handleDelete = async (leadId: string) => {
    if (!window.confirm("Permanently delete this lead?")) return;
    try {
      await deleteLead(leadId);
      setActiveMenu(null);
    } catch {
      showToast('Deletion failed', 'error');
    }
  };

  const filteredLeads = leads.filter(l => {
    let match = true;
    if (statusFilter !== 'all') match = l.leadStatus === statusFilter;
    if (match && searchTerm) {
      const lower = searchTerm.toLowerCase();
      match = l.studentName.toLowerCase().includes(lower) || 
              l.parentName.toLowerCase().includes(lower) ||
              !!(l.phone && l.phone.includes(lower));
    }
    return match;
  });

  return (
    <>
      <div className="w-full bg-white rounded-[3rem] border border-gray-100 shadow-2xl shadow-gray-200/40 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-10 py-7 text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Student</th>
                <th className="px-10 py-7 text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Stage</th>
                <th className="px-10 py-7 text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Where from?</th>
                <th className="px-10 py-7 text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Phone</th>
                <th className="px-10 py-7 text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredLeads.map((lead) => {
                const stageInfo = STAGES.find(s => s.id === lead.stage);
                const isMissed = lead.followUpStatus === 'missed';
                
                return (
                  <tr key={lead.id} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="px-10 py-7">
                      <div className="flex items-center gap-5">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-0.5 shadow-lg group-hover:rotate-3 transition-transform">
                          <div className="w-full h-full rounded-[0.9rem] bg-white flex items-center justify-center font-bold text-blue-600 text-lg uppercase italic">
                            {lead.studentName.charAt(0)}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-gray-900 tracking-tight leading-none">{lead.studentName}</span>
                            {isMissed && <AlertCircle size={14} className="text-rose-500 animate-pulse" />}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{lead.parentName}</span>
                            {lead.student_age && (
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md text-[8px] font-bold">AGE: {lead.student_age}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-7">
                      <div className="flex flex-col gap-2">
                        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border w-fit ${STATUS_COLORS[lead.leadStatus || 'active']}`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${STATUS_DOTS[lead.leadStatus || 'active']} animate-pulse`} />
                          <span className="text-[9px] font-bold uppercase tracking-widest">{STATUS_LABELS[lead.leadStatus || 'active']}</span>
                        </div>
                        <div className={cn(
                          "px-3 py-1 text-[9px] font-bold uppercase tracking-widest rounded-lg border w-fit",
                          stageInfo?.color
                        )}>
                          {lead.stage}
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-7">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2 text-xs font-bold text-gray-700">
                          <MapPin size={14} className="text-blue-500" />
                          {lead.source?.substring(0, 20) || 'Direct Entry'}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-tight">
                          <Calendar size={12} className="text-indigo-400" />
                          Joined {new Date(lead.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-7">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-bold text-gray-700">{lead.phone || 'NO PHONE'}</span>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          <MessageSquare size={12} className="text-emerald-500" />
                          {lead.notes?.length || 0} Notes
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-7 text-right relative">
                      <button 
                        onClick={() => setActiveMenu(activeMenu === lead.id ? null : lead.id)}
                        className="p-3 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-2xl transition-all"
                      >
                        <MoreVertical size={20} />
                      </button>

                      {activeMenu === lead.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                          <div className="absolute right-10 top-16 w-56 bg-white rounded-[2rem] shadow-2xl border border-gray-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                            <button 
                              onClick={() => { setSelectedLeadId(lead.id); setActiveMenu(null); }}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors"
                            >
                              <User size={16} />
                              Open Profile
                            </button>
                            <div className="my-2 border-t border-gray-50" />
                            
                            <p className="px-5 py-1 text-[8px] font-bold text-gray-400 uppercase tracking-[0.2em]">Mark as</p>
                            {Object.entries(STATUS_LABELS).map(([val, label]) => (
                              <button
                                key={val}
                                onClick={() => handleStatusUpdate(lead.id, val)}
                                className={`w-full px-5 py-2 text-[9px] font-bold uppercase tracking-widest flex items-center gap-3 transition-colors ${lead.leadStatus === val ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:bg-gray-50'}`}
                              >
                                <div className={`w-1.5 h-1.5 rounded-full ${STATUS_DOTS[val]}`} />
                                {label}
                              </button>
                            ))}
                            
                            <div className="my-2 border-t border-gray-50" />
                            <p className="px-5 py-1 text-[8px] font-bold text-gray-400 uppercase tracking-[0.2em]">Change Step</p>
                            <div className="max-h-48 overflow-y-auto">
                              {STAGES.map((s) => (
                                <button
                                  key={s.id}
                                  onClick={() => handleStageUpdate(lead.id, s.id as LeadStage)}
                                  className={`w-full px-5 py-2 text-[9px] font-bold uppercase tracking-widest flex items-center gap-3 transition-colors ${lead.stage === s.id ? 'text-indigo-600 bg-indigo-50' : 'text-gray-500 hover:bg-gray-50'}`}
                                >
                                  <div className={`w-1.5 h-1.5 rounded-full ${s.color.split(' ')[0]}`} />
                                  {s.title}
                                </button>
                              ))}
                            </div>

                            <div className="my-2 border-t border-gray-50" />
                            <button 
                              onClick={() => handleDelete(lead.id)}
                              className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                            >
                              <Trash2 size={16} />
                              Delete
                            </button>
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
      </div>

      {selectedLeadId && (
        <LeadProfileModal isOpen={!!selectedLeadId} onClose={() => setSelectedLeadId(null)} leadId={selectedLeadId} />
      )}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
};
