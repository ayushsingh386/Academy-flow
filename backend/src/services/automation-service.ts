import { SupabaseClient } from '@supabase/supabase-js';
import { WhatsAppService } from './WhatsAppService';

export type TriggerEvent = 
  | 'lead_created' 
  | 'stage_changed' 
  | 'no_response_24h' 
  | 'demo_scheduled' 
  | 'demo_completed'
  | 'payment_due'
  | 'attendance_missed'
  | 'manual_trigger';

export interface AutomationRule {
  id: string;
  academy_id: string;
  trigger_event: TriggerEvent;
  condition: any;
  action_type: 'assign_sales' | 'auto_assign' | 'send_whatsapp' | 'create_task' | 'mark_next_action';
  action_config: any;
  delay_minutes: number;
  is_active: boolean;
}

export class AutomationService {
  private supabase: SupabaseClient;

  constructor(supabase: SupabaseClient) {
    this.supabase = supabase;
  }

  /**
   * Main entry point for triggering automation events
   */
  async trigger(academyId: string, event: TriggerEvent, leadId: string, context: any = {}) {
    console.log(`[Automation] Triggered event: ${event} for lead: ${leadId}`);

    try {
      // 1. Log the activity
      await this.logActivity(academyId, leadId, event, context.description || `Event triggered: ${event}`);

      // 2. Fetch active rules for this event
      const { data: rules, error } = await this.supabase
        .from('automation_rules')
        .select('*')
        .eq('academy_id', academyId)
        .eq('trigger_event', event)
        .eq('is_active', true);

      if (error) throw error;
      if (!rules || rules.length === 0) return;

      // 3. Process each rule
      for (const rule of rules) {
        if (this.evaluateCondition(rule.condition, context.lead || {})) {
          if (rule.delay_minutes > 0) {
            // TODO: Schedule delayed action (handled by cron/queue)
            console.log(`[Automation] Scheduling delayed action for rule: ${rule.id}`);
          } else {
            await this.executeAction(rule, leadId, academyId, event, context);
          }
        }
      }
    } catch (err: any) {
      console.error(`[Automation Error] ${err.message}`);
    }
  }

  private evaluateCondition(condition: any, lead: any): boolean {
    if (!condition || Object.keys(condition).length === 0) return true;
    
    // Simple equality check for now
    for (const [key, value] of Object.entries(condition)) {
      if (lead[key] !== value) return false;
    }
    return true;
  }

  private async executeAction(rule: AutomationRule, leadId: string, academyId: string, event: TriggerEvent, context: any = {}) {
    console.log(`[Automation] Executing action: ${rule.action_type} for lead: ${leadId}`);
    
    try {
      let status = 'success';
      let message = '';

      switch (rule.action_type) {
        case 'assign_sales':
          const salesId = rule.action_config.sales_id;
          if (salesId) {
            await this.supabase.from('leads').update({ assigned_sales_id: salesId }).eq('id', leadId);
            message = `Assigned sales representative: ${salesId}`;
          }
          break;

        case 'auto_assign':
          // ── AUTO ASSIGNMENT LOGIC ──
          // Find all active coaches/staff for this academy
          const { data: staff } = await this.supabase
            .from('coaches')
            .select('id')
            .eq('academy_id', academyId)
            .eq('is_frozen', false);

          if (staff && staff.length > 0) {
            // Find coach with fewest active leads
            const { data: counts } = await this.supabase
              .from('leads')
              .select('assigned_coach_id')
              .eq('academy_id', academyId)
              .eq('lead_status', 'active');

            let finalCoachId = staff[0].id;
            if (counts) {
              const coachCounts: Record<string, number> = {};
              staff.forEach(s => coachCounts[s.id] = 0);
              counts.forEach(l => {
                if (l.assigned_coach_id && coachCounts[l.assigned_coach_id] !== undefined) {
                  coachCounts[l.assigned_coach_id]++;
                }
              });
              finalCoachId = Object.entries(coachCounts).sort((a, b) => a[1] - b[1])[0][0];
            }
            
            await this.supabase.from('leads').update({ assigned_coach_id: finalCoachId }).eq('id', leadId);
            message = `Auto-assigned to coach: ${finalCoachId}`;
          }
          break;

        case 'send_whatsapp':
          const { data: leadData } = await this.supabase.from('leads').select('*').eq('id', leadId).single();
          if (leadData?.phone) {
            const result = await WhatsAppService.sendByTrigger({
              academyId,
              to: leadData.phone,
              leadId,
              variables: { 
                name: leadData.name,
                ...context.variables
              },
              triggerEvent: event,
              messageType: 'TEMPLATE'
            });
            if (!result.success) throw new Error(result.error);
            message = `WhatsApp automation message triggered for ${leadData.phone}`;
          }
          break;

        case 'create_task':
          await this.supabase.from('tasks').insert([{
            academy_id: academyId,
            lead_id: leadId,
            title: rule.action_config.title || 'Automation Task',
            description: rule.action_config.description || 'Task created by automation',
            due_date: new Date(Date.now() + (rule.action_config.due_in_hours || 24) * 60 * 60 * 1000).toISOString()
          }]);
          message = `Task created: ${rule.action_config.title}`;
          break;

        case 'mark_next_action':
          await this.supabase.from('leads').update({ 
            metadata: { ...rule.action_config.metadata, next_action_required: true } 
          }).eq('id', leadId);
          message = 'Marked next action as required';
          break;

        default:
          throw new Error(`Unknown action type: ${rule.action_type}`);
      }

      await this.logAutomation(academyId, rule.id, leadId, status, message);
    } catch (err: any) {
      console.error(`[Automation Action Error] ${err.message}`);
      await this.logAutomation(academyId, rule.id, leadId, 'failed', err.message);
    }
  }

  private async logActivity(academyId: string, leadId: string, eventType: string, description: string) {
    await this.supabase.from('lead_activity_log').insert([{
      academy_id: academyId,
      lead_id: leadId,
      event_type: eventType,
      description
    }]);
  }

  private async logAutomation(academyId: string, ruleId: string, leadId: string, status: string, message: string) {
    await this.supabase.from('automation_logs').insert([{
      academy_id: academyId,
      rule_id: ruleId,
      lead_id: leadId,
      status,
      message
    }]);
  }
}
