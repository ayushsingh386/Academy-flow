import { createContext } from 'react';
import type { Lead, LeadStage } from '../types';

interface LeadContextType {
  leads: Lead[];
  loading: boolean;
  error: string | null;
  refreshLeads: () => void;
  addLead: (lead: Partial<Lead>) => Promise<void>;
  updateLead: (id: string, lead: Partial<Lead>) => Promise<void>;
  bulkAddLeads: (leads: Partial<Lead>[]) => Promise<void>;
  updateLeadStage: (id: string, stage: LeadStage) => Promise<void>;
  addNote: (id: string, note: string) => Promise<void>;
  logCall: (id: string, details: string) => Promise<void>;
  setFollowUp: (id: string, date: string, note: string) => Promise<void>;
  updateLeadStatus: (id: string, status: string) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  syncGoogleSheets: () => Promise<void>;
}

export const LeadContext = createContext<LeadContextType | undefined>(undefined);

// Map database stage ENUMs to frontend display values
const STAGE_MAP: Record<string, LeadStage> = {
  'NEW': 'New',
  'DEMO_SCHEDULING': 'Demo Scheduling',
  'FOLLOW_UP_NEEDED': 'Follow Up Needed',
  'TALK_LATER': 'Talk Later',
  'DEMO_DONE_CLASS_LATER': 'Demo Done - Class Later',
  'LOST': 'Not Interested (Lost)',
  'NOT_INTERESTED': 'Not Interested (Lost)',
  'CONVERTED': 'Converted',
  // Legacy DB stages to new states
  'CONTACTED': 'Follow Up Needed',
  'DEMO_SCHEDULED': 'Demo Scheduling',
  'DEMO_COMPLETED': 'Demo Done - Class Later',
  // Also support frontend values in case they're already mapped
  'New': 'New',
  'Demo Scheduling': 'Demo Scheduling',
  'Follow Up Needed': 'Follow Up Needed',
  'Talk Later': 'Talk Later',
  'Demo Done - Class Later': 'Demo Done - Class Later',
  'Converted': 'Converted',
  'Not Interested (Lost)': 'Not Interested (Lost)',
};

const mapStage = (dbStage: string | null | undefined): LeadStage => {
  if (!dbStage) return 'New';
  return STAGE_MAP[dbStage] || 'New';
};

interface LeadBackend {
  id: string;
  student_name: string;
  parent_name: string;
  phone: string;
  email: string;
  stage: string;
  source?: string;
  created_at: string;
  last_contacted_at?: string;
  next_follow_up_at?: string;
  follow_up_note?: string;
  follow_up_status?: string;
  lead_status?: string;
  student_age?: number;
  student_level?: string;
}

export const mapBackendToLead = (l: LeadBackend): Lead => ({
  id: l.id,
  studentName: l.student_name,
  parentName: l.parent_name,
  phone: l.phone,
  email: l.email,
  stage: mapStage(l.stage),
  source: l.source || 'Direct',
  createdAt: l.created_at,
  lastContactedAt: l.last_contacted_at,
  nextFollowUpAt: l.next_follow_up_at,
  followUpNote: l.follow_up_note,
  followUpStatus: l.follow_up_status as 'on_time' | 'missed' | undefined,
  leadStatus: (l.lead_status || 'active') as 'active' | 'inactive' | 'cold',
  student_age: l.student_age,
  student_level: l.student_level as any, // Cast to any temporarily or use a helper to validate
  notes: [], 
  tasks: [],
  reminders: [],
  interactions: []
});

// LeadProvider component moved to LeadProvider.tsx
// useLeads moved to hooks/useLeads.ts
