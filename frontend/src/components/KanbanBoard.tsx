import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { useLeads } from '../hooks/useLeads';
import { STAGES, type LeadStage, type Lead } from '../types';
import { MessageSquare, PhoneCall, MapPin, User, ChevronRight, AlertCircle, X } from 'lucide-react';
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
        className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 rounded-lg border border-gray-100 hover:border-gray-300 transition-colors"
        title="Change status"
      >
        <div className={`w-1.5 h-1.5 rounded-full ${STATUS_COLORS[current]}`} />
        <span className="text-[9px] font-bold uppercase text-gray-500 tracking-tighter">{STATUS_LABELS[current]}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-20 overflow-hidden min-w-[120px]">
          {Object.entries(STATUS_LABELS).map(([val, label]) => (
            <button
              key={val}
              onClick={() => { onUpdate(lead.id, val); setOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-bold hover:bg-gray-50 transition-colors ${current === val ? 'bg-blue-50 text-blue-600' : 'text-gray-600'}`}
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
          className={`bg-white p-4 rounded-xl shadow-sm border transition-all cursor-grab active:cursor-grabbing group mb-3 ${
            snapshot.isDragging ? 'shadow-lg border-blue-400 rotate-2' :
            isMissed ? 'border-red-500 bg-red-50/10' : 'border-gray-200 hover:border-blue-300'
          }`}
        >
          {isMissed && (
            <div className="flex items-center gap-1.5 mb-2 bg-red-500 text-white text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg w-fit shadow-md shadow-red-500/20">
              <PhoneCall size={10} /> Follow-up Missed
            </div>
          )}
          <div className="flex justify-between items-start mb-2">
            <div className="min-w-0">
              <h4 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors truncate">{lead.studentName}</h4>
              <div className="flex items-center text-xs text-gray-500 mt-1">
                <User size={12} className="mr-1 shrink-0" /> <span className="truncate">{lead.parentName}</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                {lead.student_age && (
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md font-bold">Age: {lead.student_age}</span>
                )}
                {lead.student_level && (
                  <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-md font-bold border border-indigo-100/50">{lead.student_level}</span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
              <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${stageInfo?.color}`}>{stageInfo?.title || lead.stage}</span>
              <StatusPicker lead={lead} onUpdate={onStatusUpdate} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center text-gray-500">
            <div className="flex items-center space-x-3">
              <div className="flex items-center text-xs" title="Notes">
                <MessageSquare size={14} className="mr-1" />{lead.notes?.length || 0}
              </div>
              <div className="flex items-center text-xs text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full" title="Source">
                <MapPin size={12} className="mr-1" />{lead.source?.substring(0, 10)}
              </div>
            </div>
            <button className="text-gray-400 group-hover:text-blue-600 transition-colors"><ChevronRight size={16} /></button>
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

    // ── Guard: DEMO_SCHEDULED → must have an active demo ──
    if (destStage === 'Demo Scheduled') {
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

    // ── Guard: DEMO_COMPLETED → demo must be 30+ min old ──
    if (destStage === 'Demo Done') {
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

    updateLeadStage(draggableId, destStage);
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
      <div className="flex h-full overflow-x-auto gap-6 pb-8 px-4 w-full scrollbar-hide">
        <DragDropContext onDragEnd={onDragEnd}>
          {STAGES.map((stage) => {
            const stageLeads = getLeadsByStage(stage.id);
            return (
              <div key={stage.id} className="min-w-[320px] w-[320px] flex flex-col bg-gray-50/50 rounded-2xl p-4 border border-gray-100 h-full max-h-[calc(100vh-140px)]">
                <div className="flex items-center justify-between mb-4 px-1">
                  <h3 className="font-semibold text-gray-700 flex items-center">
                    <div className={`w-2 h-2 rounded-full mr-2 ${stage.color.split(' ')[0]}`} />
                    {stage.title}
                  </h3>
                  <span className="text-sm font-medium text-gray-500 bg-white px-2 py-1 rounded-md shadow-sm border border-gray-100">
                    {stageLeads.length}
                  </span>
                </div>
                <Droppable droppableId={stage.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 overflow-y-auto min-h-[150px] p-1 rounded-xl transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50/50' : ''}`}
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
