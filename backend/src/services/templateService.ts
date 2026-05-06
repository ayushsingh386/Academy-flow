import { supabase } from '../config/supabase';

interface TemplateData {
  parent_name?: string;
  academy_name?: string;
  demo_link?: string;
  student_name?: string;
  due_amount?: string;
  due_date?: string;
}

/**
 * Service to handle WhatsApp message templates and variable injection
 */
export class TemplateService {
  /**
   * Fetches the specific template for an academy
   */
  static async getTemplate(academyId: string, type: 'NEW_LEAD' | 'DEMO_REMINDER' | 'PAYMENT_REMINDER') {
    const { data, error } = await supabase
      .from('message_templates')
      .select('message_body')
      .eq('academy_id', academyId)
      .eq('type', type)
      .single();

    if (error) return null;
    return data.message_body;
  }

  /**
   * Replaces placeholders in a template string with actual data
   * Placeholders: {{parent_name}}, {{academy_name}}, {{demo_link}}, etc.
   */
  static formatMessage(template: string, data: TemplateData): string {
    let formatted = template;
    
    // Replace all occurrences of each key
    Object.entries(data).forEach(([key, value]) => {
      if (value) {
        const placeholder = new RegExp(`{{${key}}}`, 'g');
        formatted = formatted.replace(placeholder, value);
      }
    });

    return formatted;
  }

  /**
   * Helper to fetch academy info and format a message in one go.
   * Returns null if template is missing, allowing callers to handle fallbacks.
   */
  static async getFormattedMessage(academyId: string, type: 'NEW_LEAD' | 'DEMO_REMINDER' | 'PAYMENT_REMINDER', data: TemplateData) {
    const template = await this.getTemplate(academyId, type);
    if (!template) {
      return null;
    }

    // Auto-fetch academy name if not provided
    if (!data.academy_name) {
      const { data: academy } = await supabase.from('academies').select('name').eq('id', academyId).single();
      if (academy) data.academy_name = academy.name;
    }

    return this.formatMessage(template, data);
  }
}
