import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { useLeads } from '../hooks/useLeads';
import { STAGES, type LeadStage, type Lead } from '../types';
import { MessageSquare, PhoneCall, MapPin, User, ChevronRight, AlertCircle, X, Zap, MessageCircle } from 'lucide-react';
import { cn, getWhatsAppLink } from '../lib/utils';
import LeadProfileModal from './LeadProfileModal';
import { fetchWithAuth } from '../lib/api';

const STATUS_COLORS: Record<string, string> = {
  active:   'bg-emerald-500',
  inactive: 'bg-amber-500',
  cold:     'bg-slate-400'
};

const STATUS_LABELS: Record<string, string> = {
  active:   'Active',
  inactive: 'Inactive',
  cold:     'Cold'
};

// Inline status picker for each lead card
const StatusPicker: React.FC<{ lead: Lead; onUpdate: (id: string, status: string) => void }> = ({ lead, onUpdate }) => {
  const [open, setOpen] = useState(false);
  const current = lead.leadStatus || 'active';

  return (
    <div className="relative" onClick={e => e.stopPropagation()}>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all active:scale-95"
        title="Change status"
      >
        <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[current]}`} />
        <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-[0.05em]">{STATUS_LABELS[current]}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white dark:bg-[#0c0f1d] border border-gray-200 dark:border-slate-800/80 rounded-xl shadow-xl z-20 overflow-hidden min-w-[120px]">
          {Object.entries(STATUS_LABELS).map(([val, label]) => (
            <button
              key={val}
              onClick={() => { onUpdate(lead.id, val); setOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors ${current === val ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}
            >
              <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[val]}`} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const LeadCard: React.FC<{ lead: Lead; index: number; onClick: () => void; onStatusUpdate: (id: string, status: string) => void }> = ({ lead, index, onClick, onStatusUpdate }) => {
  const isMissed = lead.followUpStatus === 'missed';
  const stageInfo = STAGES.find(s => s.id === lead.stage);

  return (
    <Draggable draggableId={lead.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={onClick}
          className={`bg-white dark:bg-[#0c0f1d] p-4 rounded-xl shadow-sm border transition-all cursor-grab active:cursor-grabbing group mb-3 ${
            snapshot.isDragging ? 'shadow-lg border-blue-400 dark:border-blue-500 rotate-2' :
            isMissed ? 'border-red-500 dark:border-red-500 bg-red-50/10 dark:bg-red-950/10' : 'border-gray-200 dark:border-slate-800/80 hover:border-blue-300 dark:hover:border-blue-500/50'
          }`}
        >
          {isMissed && (
            <div className="flex items-center gap-2 mb-3 bg-rose-600 text-white text-[11px] font-bold uppercase tracking-[0.1em] px-3 py-1.5 rounded-xl w-fit shadow-lg shadow-rose-600/20">
              <PhoneCall size={11} /> Follow-up Missed
            </div>
          )}
          <div className="flex justify-between items-start mb-2">
            <div className="min-w-0">
              <h4 className="text-[14px] font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate tracking-tight">
                {lead.studentName}
              </h4>
              <div className="flex items-center text-[12px] text-slate-500 dark:text-slate-400 mt-1 font-medium">
                <User size={12} className="mr-1.5 shrink-0 opacity-60" /> <span className="truncate">{lead.parentName}</span>
              </div>
              <div className="flex items-center gap-2 mt-3">
                {lead.student_age && (
                  <span className="text-[10px] bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Age: {lead.student_age}</span>
                )}
                {lead.student_level && (
                  <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded font-bold border border-indigo-100/30 dark:border-indigo-900/50 uppercase tracking-wider">{lead.student_level}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-3 shrink-0">
              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full tracking-wider ${stageInfo?.color}`}>{stageInfo?.title || lead.stage}</span>
              {lead.ai_score !== undefined && lead.ai_score !== null && (
                <div 
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase tracking-tighter shadow-sm cursor-help",
                    lead.ai_score >= 80 ? "bg-orange-500 text-white border-orange-400 dark:border-orange-500" :
                    lead.ai_score >= 50 ? "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/50" :
                    "bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700/60"
                  )}
                  title={lead.ai_score_reason || 'AI Lead Hotness Score'}
                >
                  <Zap size={10} fill={lead.ai_score >= 80 ? "white" : "currentColor"} />
                  {lead.ai_score}%
                </div>
              )}
              <StatusPicker lead={lead} onUpdate={onStatusUpdate} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-800/80 flex justify-between items-center text-gray-500 dark:text-slate-400">
            <div className="flex items-center space-x-3">
              <div className="flex items-center text-[11px] font-bold text-slate-400 dark:text-slate-500" title="Notes">
                <MessageSquare size={12} className="mr-1.5 opacity-50" />{lead.notes?.length || 0}
              </div>
              <div className="flex items-center text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-1 rounded-lg uppercase tracking-wider" title="Source">
                <MapPin size={10} className="mr-1" />{lead.source?.substring(0, 10)}
              </div>
              <a 
                href={getWhatsAppLink(lead.phone, `Hello ${lead.parentName}! 👋 This is Imperial Chess World. How can we help you today?`)} 
                target="_blank" 
                rel="noreferrer"
                className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-all border border-emerald-100/50 dark:border-emerald-900/50"
                onClick={e => e.stopPropagation()}
                title="Chat on WhatsApp"
              >
                <MessageCircle size={12} />
              </a>
            </div>
            <button className="text-gray-400 dark:text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"><ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </Draggable>
  );
};

// Toast notification component
const Toast: React.FC<{ msg: string; type: 'warn' | 'error'; onClose: () => void }> = ({ msg, type, onClose }) => (
  <div className={`fixed bottom-6 right-6 z-[100] flex items-center gap-3 px-5 py-4 rounded-2xl shadow-2xl font-bold text-sm max-w-sm animate-in slide-in-from-bottom-4 duration-300 ${type === 'error' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'}`}>
    <AlertCircle size={18} />
    <span>{msg}</span>
    <button onClick={onClose} className="ml-2 hover:opacity-70"><X size={16} /></button>
  </div>
);

export const KanbanBoard: React.FC<{ statusFilter?: string; searchTerm?: string }> = ({
  statusFilter = 'all', searchTerm = ''
}) => {
  const { leads, updateLeadStage, updateLeadStatus } = useLeads();
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'warn' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'warn' | 'error' = 'warn') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  // Update lead status inline
  const handleStatusUpdate = async (leadId: string, status: string) => {
    try {
      await updateLeadStatus(leadId, status);
    } catch {
      showToast('Failed to update inquiry status', 'error');
    }
  };

  const onDragEnd = async (result: DropResult) => {
    const { destination, draggableId, source } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;

    const destStage = destination.droppableId as LeadStage;
    const lead = leads.find(l => l.id === draggableId);
    if (!lead) return;

    // ── Guard: DEMO_SCHEDULING → must have an active demo ──
    if (destStage === 'Demo Scheduling') {
      try {
        const demos: any[] = await fetchWithAuth(`/demos?lead_id=${draggableId}`);
        const hasScheduled = (demos || []).some(d => d.status === 'SCHEDULED');
        if (!hasScheduled) {
          showToast('⚠ No trial class scheduled. Please schedule a trial class first.', 'warn');
          return;
        }
      } catch {
        // Allow move if we can't check (network issue)
      }
    }

    // ── Guard: DEMO_DONE_CLASS_LATER → demo must be 30+ min old ──
    if (destStage === 'Demo Done - Class Later') {
      try {
        const demos: any[] = await fetchWithAuth(`/demos?lead_id=${draggableId}`);
        const scheduled = (demos || []).find(d => d.status === 'SCHEDULED');
        if (scheduled) {
          const demoEndTime = new Date(scheduled.demo_time).getTime() + 30 * 60 * 1000;
          if (Date.now() < demoEndTime) {
            const remaining = Math.ceil((demoEndTime - Date.now()) / 60000);
            showToast(`⏱ Trial class hasn't finished yet. Wait ${remaining} min more.`, 'warn');
            return;
          }
        }
      } catch {
        // Allow if check fails
      }
    }

    try {
      await updateLeadStage(draggableId, destStage);
    } catch {
      showToast('Failed to update stage. Please try again.', 'error');
    }
  };

  const getLeadsByStage = (stageId: LeadStage) => {
    let filtered = leads.filter(l => l.stage === stageId);
    if (statusFilter !== 'all') filtered = filtered.filter(l => l.leadStatus === statusFilter);
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(l =>
        l.studentName.toLowerCase().includes(lower) || l.parentName.toLowerCase().includes(lower)
      );
    }
    return filtered;
  };

  return (
    <>
      <div className="flex overflow-x-auto gap-6 pb-12 px-4 w-full scrollbar-hide">
        <DragDropContext onDragEnd={onDragEnd}>
          {STAGES.map((stage) => {
            const stageLeads = getLeadsByStage(stage.id);
            return (
              <div key={stage.id} className="min-w-[85vw] sm:min-w-[320px] w-[85vw] sm:w-[320px] flex flex-col bg-gray-50/50 dark:bg-slate-950/40 rounded-2xl p-3 md:p-4 border border-gray-100 dark:border-slate-800/80 h-fit">
                <div className="flex items-center justify-between mb-5 px-1">
                  <h3 className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em] flex items-center">
                    <div className={`w-2 h-2 rounded-full mr-2.5 ${stage.color.split(' ')[0]}`} />
                    {stage.title}
                  </h3>
                  <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-[#0c0f1d] px-2 py-1 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800/80">
                    {stageLeads.length}
                  </span>
                </div>
                <Droppable droppableId={stage.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 min-h-[300px] p-1 rounded-xl transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''}`}
                    >
                      {stageLeads.map((lead, index) => (
                        <LeadCard
                          key={lead.id} lead={lead} index={index}
                          onClick={() => setSelectedLeadId(lead.id)}
                          onStatusUpdate={handleStatusUpdate}
                        />
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </DragDropContext>
      </div>

      {selectedLeadId && (
        <LeadProfileModal isOpen={!!selectedLeadId} onClose={() => setSelectedLeadId(null)} leadId={selectedLeadId} />
      )}
      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
};

export default KanbanBoard;
