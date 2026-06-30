import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLeads } from '../hooks/useLeads';
import { STAGES } from '../types';
import { Phone, Edit3, Calendar, Mail } from 'lucide-react';
import LeadProfileModal from './LeadProfileModal';
import AddLeadModal from './AddLeadModal';
import ScheduleDemoModal from './ScheduleDemoModal';
import { fetchWithAuth } from '../lib/api';
import { type Lead } from '../types';

// Row background colors keyed by stage — softer tints for a spreadsheet feel
const ROW_BG: Record<string, string> = {
  'New':                    'bg-white hover:bg-slate-50/50',
  'Demo Scheduling':        'bg-sky-50/60 hover:bg-sky-100/60',
  'Follow Up Needed':       'bg-yellow-50/60 hover:bg-yellow-100/60',
  'Talk Later':             'bg-orange-50/60 hover:bg-orange-100/60',
  'Demo Done - Class Later':'bg-blue-50/80 hover:bg-blue-100/80',
  'Converted':              'bg-emerald-50/50 hover:bg-emerald-100/50',
  'Not Interested (Lost)':  'bg-rose-50/50 hover:bg-rose-100/50',
};

// Left border accent per stage
const ROW_BORDER: Record<string, string> = {
  'New':                    'border-l-4 border-l-slate-200',
  'Demo Scheduling':        'border-l-4 border-l-sky-400',
  'Follow Up Needed':       'border-l-4 border-l-yellow-400',
  'Talk Later':             'border-l-4 border-l-orange-400',
  'Demo Done - Class Later':'border-l-4 border-l-blue-600',
  'Converted':              'border-l-4 border-l-emerald-400',
  'Not Interested (Lost)':  'border-l-4 border-l-rose-400',
};

interface LeadsListViewProps {
  searchTerm: string;
  statusFilter: string[];
  onToggleFilter?: (stageId: string) => void;
}

export const LeadsListView: React.FC<LeadsListViewProps> = ({ searchTerm, statusFilter, onToggleFilter }) => {
  const navigate = useNavigate();
  const { leads, refreshLeads } = useLeads();
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // States for direct rescheduling modal
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [demoModalLeadId, setDemoModalLeadId] = useState<string | null>(null);
  const [editingDemoForModal, setEditingDemoForModal] = useState<any>(null);

  // Filter and sort leads
  const filteredLeads = leads.filter(lead => {
    const matchesSearch = 
      lead.studentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.parentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.phone?.includes(searchTerm);
    
    const matchesStatus = statusFilter.length === 0 || statusFilter.includes(lead.stage);
    
    return matchesSearch && matchesStatus;
  });

  // Sort: Active at top, Lost/Converted at bottom
  const sortedLeads = [...filteredLeads].sort((a, b) => {
    const bottomStages = ['Not Interested (Lost)', 'Converted'];
    const aIsBottom = bottomStages.includes(a.stage);
    const bIsBottom = bottomStages.includes(b.stage);
    
    if (aIsBottom && !bIsBottom) return 1;
    if (!aIsBottom && bIsBottom) return -1;
    
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const getStageColor = (stageName: string) => {
    const stageInfo = STAGES.find(s => s.id === stageName);
    return stageInfo ? stageInfo.color : 'bg-gray-50 text-gray-600 border border-gray-100';
  };

  const handleLogCall = (leadId: string) => {
    navigate(`/leads/${leadId}/call-log`);
  };

  const handleEdit = (lead: Lead) => {
    setEditingLead(lead);
    setIsEditOpen(true);
  };

  const handleRescheduleDemo = async (leadId: string) => {
    try {
      const demos: any[] = await fetchWithAuth(`/demos?lead_id=${leadId}`);
      const latestDemo = (demos || []).sort((a: any, b: any) =>
        new Date(b.demo_time).getTime() - new Date(a.demo_time).getTime()
      )[0] || null;

      setDemoModalLeadId(leadId);
      setEditingDemoForModal(latestDemo);
      setIsDemoModalOpen(true);
    } catch {
      setDemoModalLeadId(leadId);
      setEditingDemoForModal(null);
      setIsDemoModalOpen(true);
    }
  };

  return (
    <div className="w-full h-full flex flex-col space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap gap-2 mb-2 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest mr-2 flex items-center">Legend:</span>
        {STAGES.map(stage => {
          const isActive = statusFilter.includes(stage.id);
          return (
            <button
              key={stage.id}
              onClick={() => onToggleFilter?.(stage.id)}
              className={`px-3 py-1 text-[10px] font-bold rounded-lg uppercase tracking-wider transition-all cursor-pointer ${
                isActive 
                  ? `${stage.color} ring-2 ring-offset-1 ring-blue-400 shadow-sm` 
                  : `bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100`
              }`}
            >
              {stage.title}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-200">
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest w-32">Actions</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Student</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Age/Level</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Parent</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Contact</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
                <th className="py-4 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sortedLeads.map((lead) => {
                const isBottom = ['Not Interested (Lost)', 'Converted'].includes(lead.stage);
                const rowBg = ROW_BG[lead.stage] || 'bg-white hover:bg-gray-50';
                const rowBorder = ROW_BORDER[lead.stage] || '';

                return (
                  <tr
                    key={lead.id}
                    className={`transition-all group ${isBottom ? 'opacity-60 hover:opacity-100' : ''}`}
                  >
                    <td className={`py-3.5 px-4 ${rowBg} ${rowBorder}`}>
                      <div className="flex items-center gap-1.5">
                        <button 
                          onClick={() => handleLogCall(lead.id)}
                          className="p-2 bg-blue-100/80 text-blue-600 hover:bg-blue-600 hover:text-white rounded-lg transition-all shadow-sm active:scale-95"
                          title="Log Call"
                        >
                          <Phone size={13} />
                        </button>
                        <button 
                          onClick={() => handleEdit(lead)}
                          className="p-2 bg-slate-100/80 text-slate-600 hover:bg-slate-800 hover:text-white rounded-lg transition-all shadow-sm active:scale-95"
                          title="Edit Lead"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button 
                          onClick={() => handleRescheduleDemo(lead.id)}
                          className="p-2 bg-purple-100/80 text-purple-600 hover:bg-purple-600 hover:text-white rounded-lg transition-all shadow-sm active:scale-95"
                          title="Schedule / Reschedule Demo"
                        >
                          <Calendar size={13} />
                        </button>
                      </div>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg} cursor-pointer`} onClick={() => { setSelectedLeadId(lead.id); setIsProfileOpen(true); }}>
                      <div className="font-bold text-sm text-blue-600 hover:underline">{lead.studentName}</div>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg}`}>
                      <div className="text-xs font-medium text-gray-600">
                        {lead.student_age ? `${lead.student_age} yrs` : '-'}
                        {lead.student_level ? ` • ${lead.student_level}` : ''}
                      </div>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg}`}>
                      <div className="font-medium text-sm text-gray-600">{lead.parentName}</div>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg}`}>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600">
                          <Phone size={10} className="text-gray-400" />
                          <a href={`tel:${lead.phone}`} className="hover:text-blue-600 hover:underline transition-colors">{lead.phone}</a>
                        </div>
                        {lead.email && (
                          <div className="flex items-center gap-1.5 text-[10px] text-gray-400 truncate max-w-[150px]">
                            <Mail size={10} />
                            <a href={`mailto:${lead.email}`} className="hover:text-blue-600 hover:underline transition-colors">{lead.email}</a>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg}`}>
                      <span className={`px-3 py-1.5 text-[10px] font-bold rounded-lg uppercase tracking-wider whitespace-nowrap ${getStageColor(lead.stage)}`}>
                        {lead.stage}
                      </span>
                    </td>
                    <td className={`py-3.5 px-4 ${rowBg}`}>
                      <div className="text-xs font-medium text-gray-400">
                        {new Date(lead.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sortedLeads.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                    No leads found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedLeadId && (
        <LeadProfileModal
          isOpen={isProfileOpen}
          onClose={() => { setIsProfileOpen(false); setSelectedLeadId(null); }}
          leadId={selectedLeadId}
        />
      )}

      {isEditOpen && editingLead && (
        <AddLeadModal
          isOpen={isEditOpen}
          onClose={() => { setIsEditOpen(false); setEditingLead(null); }}
          editingLead={editingLead}
        />
      )}

      {isDemoModalOpen && (
        <ScheduleDemoModal
          isOpen={isDemoModalOpen}
          onClose={() => { setIsDemoModalOpen(false); setDemoModalLeadId(null); setEditingDemoForModal(null); }}
          editingDemo={editingDemoForModal}
          defaultLeadId={demoModalLeadId || undefined}
          onSuccess={async () => {
            await refreshLeads();
          }}
        />
      )}
    </div>
  );
};
