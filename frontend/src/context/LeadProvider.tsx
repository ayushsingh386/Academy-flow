import React, { useState, useEffect, useCallback } from 'react';
import type { Lead, LeadStage } from '../types';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { LeadContext, mapBackendToLead } from './LeadContext';

export const LeadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, academy } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLeads = useCallback(async () => {
    // Prevention: Do not hit backend if not fully authenticated or academy not yet ready
    if (!user || !academy) {
      return;
    }

    try {
      setLoading(true);
      const data = await fetchWithAuth('/leads');
      setLeads((data || []).map(mapBackendToLead));
      setError(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred';
      console.error('[Lead Sync Error]', message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [user, academy]);

  useEffect(() => {
    if (user && academy) {
      fetchLeads();
    } else {
      setLeads([]); 
      setLoading(false);
    }
  }, [user, academy, fetchLeads]);

  const addLead = async (leadData: Partial<Lead> & { assigned_coach_id?: string }) => {
    const payload: {
      student_name?: string;
      parent_name?: string;
      phone?: string;
      email?: string;
      source: string;
      student_age?: number;
      student_level?: string;
      assigned_coach_id?: string;
    } = {
      student_name: leadData.studentName,
      parent_name: leadData.parentName,
      phone: leadData.phone,
      email: leadData.email,
      source: leadData.source || 'Direct',
      student_age: leadData.student_age,
      student_level: leadData.student_level
    };

    // Only include if it's a valid ID
    if (leadData.assigned_coach_id && leadData.assigned_coach_id !== 'undefined') {
       payload.assigned_coach_id = leadData.assigned_coach_id;
    }

    await fetchWithAuth('/leads', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await fetchLeads();
  };

  const bulkAddLeads = async (leadsData: Partial<Lead>[]) => {
    await fetchWithAuth('/leads/bulk', {
      method: 'POST',
      body: JSON.stringify({ leads: leadsData })
    });
    await fetchLeads();
  };

  const updateLeadStage = async (id: string, stage: LeadStage) => {
    if (!id || id === 'undefined') return;
    
    // Reverse map frontend stage to DB enum
    const REVERSE_STAGE_MAP: Record<string, string> = {
      'New': 'NEW',
      'Contacted': 'CONTACTED',
      'Demo Scheduled': 'DEMO_SCHEDULED',
      'Demo Done': 'DEMO_COMPLETED',
      'Converted': 'CONVERTED',
      'Lost': 'LOST',
    };
    const dbStage = REVERSE_STAGE_MAP[stage] || stage;
    
    try {
      await fetchWithAuth(`/leads/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ stage: dbStage })
      });
      setLeads(prev => prev.map(l => l.id === id ? { ...l, stage } : l));
    } catch (err) {
      console.error('Failed to update stage:', err);
      await fetchLeads();
    }
  };

  const addNote = async (lead_id: string, content: string) => {
    if (!lead_id || lead_id === 'undefined' || !content) return;
    await fetchWithAuth('/activities/note', {
      method: 'POST',
      body: JSON.stringify({ lead_id, content })
    });
    await fetchLeads();
  };

  const logCall = async (lead_id: string, call_notes: string) => {
    if (!lead_id || lead_id === 'undefined') return;
    await fetchWithAuth('/activities/call', {
      method: 'POST',
      body: JSON.stringify({ lead_id, call_notes })
    });
    await fetchLeads();
  };

  const setFollowUp = async (id: string, date: string, note: string) => {
    if (!id || id === 'undefined') return;
    await fetchWithAuth(`/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ 
        next_follow_up_at: date,
        follow_up_note: note,
        follow_up_status: 'on_time' 
      })
    });
    await fetchLeads();
  };

  const updateLeadStatus = async (id: string, status: string) => {
    if (!id || id === 'undefined') return;
    try {
      await fetchWithAuth(`/leads/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ lead_status: status })
      });
      setLeads(prev => prev.map(l => l.id === id ? { ...l, leadStatus: status as 'active' | 'inactive' | 'cold' } : l));
    } catch (err) {
      console.error('Failed to update status:', err);
      await fetchLeads();
    }
  };

  const deleteLead = async (id: string) => {
    if (!id || id === 'undefined') return;
    await fetchWithAuth(`/leads/${id}`, {
      method: 'DELETE'
    });
    await fetchLeads();
  };

  return (
    <LeadContext.Provider value={{ 
      leads, loading, error, 
      refreshLeads: fetchLeads, 
      addLead, bulkAddLeads, updateLeadStage, 
      addNote, logCall, setFollowUp,
      updateLeadStatus, deleteLead
    }}>
      {children}
    </LeadContext.Provider>
  );
};
