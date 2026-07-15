import { createClient } from '@supabase/supabase-js';
import { TemplateService } from '../services/templateService';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

const DEFAULT_ACADEMY_NAME = "Imperial Chess Academy";

// ─── Meta WhatsApp Cloud API Config ───
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || '';
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const ADMIN_WHATSAPP_NUMBER = process.env.ADMIN_WHATSAPP_NUMBER || '';
const META_API_VERSION = 'v21.0';
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}/${WHATSAPP_PHONE_NUMBER_ID}`;

// ─── Interakt API Config ───
const INTERAKT_API_KEY = process.env.INTERAKT_API_KEY || '';
const INTERAKT_GENERIC_TEMPLATE = process.env.INTERAKT_GENERIC_TEMPLATE || 'generic_message';

/**
 * Parses a phone number to separate the country code and number for Interakt API
 */
function parseRecipientPhone(phone: string): { countryCode: string; phoneNumber: string } {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+')) {
    if (cleaned.startsWith('+91')) return { countryCode: '+91', phoneNumber: cleaned.slice(3) };
    if (cleaned.startsWith('+1')) return { countryCode: '+1', phoneNumber: cleaned.slice(2) };
    if (cleaned.startsWith('+44')) return { countryCode: '+44', phoneNumber: cleaned.slice(3) };
    if (cleaned.startsWith('+971')) return { countryCode: '+971', phoneNumber: cleaned.slice(4) };
    
    if (cleaned.length > 11) {
      return {
        countryCode: cleaned.slice(0, cleaned.length - 10),
        phoneNumber: cleaned.slice(cleaned.length - 10)
      };
    }
    return { countryCode: '+91', phoneNumber: cleaned.slice(1) };
  }
  
  const digits = cleaned.replace(/\+/g, '');
  if (digits.length === 10) {
    return { countryCode: '+91', phoneNumber: digits };
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return { countryCode: '+91', phoneNumber: digits.slice(2) };
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return { countryCode: '+1', phoneNumber: digits.slice(1) };
  }
  
  if (digits.length > 10) {
    const ccLen = digits.length - 10;
    return { countryCode: `+${digits.slice(0, ccLen)}`, phoneNumber: digits.slice(ccLen) };
  }
  return { countryCode: '+91', phoneNumber: digits };
}

/**
 * Formats phone number to international format (required by Meta API)
 * Strips +, spaces, dashes. Prepends 91 (India) if only 10 digits.
 */
function formatPhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-+()]/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

/**
 * Core: Send a WhatsApp text message
 * Uses Interakt API if configured, otherwise falls back to Meta Cloud API / Mock.
 */
export async function sendWhatsAppMessage(to: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
  // 1. Interakt API Flow
  if (INTERAKT_API_KEY) {
    const { countryCode, phoneNumber } = parseRecipientPhone(to);
    try {
      const response = await fetch('https://api.interakt.ai/v1/public/message/', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(INTERAKT_API_KEY + ':').toString('base64')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          countryCode,
          phoneNumber,
          type: 'Template',
          template: {
            name: INTERAKT_GENERIC_TEMPLATE,
            languageCode: 'en',
            bodyValues: [message]
          }
        })
      });

      const data = await response.json() as any;

      if (!response.ok || (data && data.result === false)) {
        console.error('[Interakt API Error]', JSON.stringify(data));
        return { success: false, error: data?.message || `Interakt returned HTTP ${response.status}` };
      }

      console.log(`[Interakt SENT] To: ${countryCode}${phoneNumber}, ID: ${data.id}`);
      return { success: true, messageId: data.id };
    } catch (err: any) {
      console.error('[Interakt Network Error]', err.message);
      return { success: false, error: err.message };
    }
  }

  // 2. Meta Cloud API Flow (or Mock fallback)
  const phone = formatPhone(to);
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    console.log(`[WhatsApp MOCK] To: ${phone}`);
    console.log(`[WhatsApp MOCK] Message: ${message}`);
    return { success: true, messageId: `mock_${Date.now()}` };
  }

  try {
    const response = await fetch(`${META_API_BASE}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'text',
        text: { preview_url: false, body: message }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('[WhatsApp API Error]', JSON.stringify(data));
      return { success: false, error: data.error?.message || 'Unknown API error' };
    }

    const messageId = data.messages?.[0]?.id;
    console.log(`[WhatsApp SENT] To: ${phone}, ID: ${messageId}`);
    return { success: true, messageId };
  } catch (err: any) {
    console.error('[WhatsApp Network Error]', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Core: Send a WhatsApp template message
 * Uses Interakt API if configured, otherwise falls back to Meta Cloud API / Mock.
 */
export async function sendWhatsAppTemplate(
  to: string, 
  templateName: string, 
  languageCode: string = 'en',
  components: any[] = []
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  // 1. Interakt API Flow
  if (INTERAKT_API_KEY) {
    const { countryCode, phoneNumber } = parseRecipientPhone(to);

    // Map Meta-style components to Interakt bodyValues and headerValues
    let bodyValues: string[] = [];
    let headerValues: string[] = [];
    if (components && Array.isArray(components)) {
      const bodyComp = components.find(c => c.type === 'body');
      if (bodyComp && Array.isArray(bodyComp.parameters)) {
        bodyValues = bodyComp.parameters.map((p: any) => String(p.text || ''));
      }
      const headerComp = components.find(c => c.type === 'header');
      if (headerComp && Array.isArray(headerComp.parameters)) {
        headerValues = headerComp.parameters.map((p: any) => String(p.text || p.image?.link || p.document?.link || ''));
      }
    }

    try {
      const payload: any = {
        countryCode,
        phoneNumber,
        type: 'Template',
        template: {
          name: templateName,
          languageCode,
          bodyValues
        }
      };

      if (headerValues.length > 0) {
        payload.template.headerValues = headerValues;
      }

      const response = await fetch('https://api.interakt.ai/v1/public/message/', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(INTERAKT_API_KEY + ':').toString('base64')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json() as any;

      if (!response.ok || (data && data.result === false)) {
        console.error('[Interakt Template API Error]', JSON.stringify(data));
        return { success: false, error: data?.message || `Interakt Template returned HTTP ${response.status}` };
      }

      console.log(`[Interakt Template SENT] To: ${countryCode}${phoneNumber}, Template: ${templateName}, ID: ${data.id}`);
      return { success: true, messageId: data.id };
    } catch (err: any) {
      console.error('[Interakt Template Network Error]', err.message);
      return { success: false, error: err.message };
    }
  }

  // 2. Meta Cloud API Flow (or Mock fallback)
  const phone = formatPhone(to);
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    console.log(`[WhatsApp Template MOCK] To: ${phone}, Template: ${templateName}`);
    console.log(`[WhatsApp Template MOCK] Components:`, JSON.stringify(components));
    return { success: true, messageId: `mock_tpl_${Date.now()}` };
  }

  try {
    const payload: any = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
      }
    };
    
    if (components.length > 0) {
      payload.template.components = components;
    }

    const response = await fetch(`${META_API_BASE}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('[WhatsApp Template API Error]', JSON.stringify(data));
      return { success: false, error: data.error?.message || 'Template send failed' };
    }

    const messageId = data.messages?.[0]?.id;
    console.log(`[WhatsApp Template SENT] To: ${phone}, Template: ${templateName}, ID: ${messageId}`);
    return { success: true, messageId };
  } catch (err: any) {
    console.error('[WhatsApp Template Network Error]', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Core: Send a message using a custom Interakt template directly
 */
export async function sendInteraktTemplateDirect(
  to: string,
  templateName: string,
  bodyValues: string[]
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (!INTERAKT_API_KEY) {
    return { success: false, error: 'Interakt API Key is not configured' };
  }

  const { countryCode, phoneNumber } = parseRecipientPhone(to);
  try {
    const payload = {
      countryCode,
      phoneNumber,
      type: 'Template',
      template: {
        name: templateName,
        languageCode: 'en',
        bodyValues
      }
    };

    const response = await fetch('https://api.interakt.ai/v1/public/message/', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(INTERAKT_API_KEY + ':').toString('base64')}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json() as { result?: boolean; id?: string; message?: string };

    if (!response.ok || (data && data.result === false)) {
      console.error(`[Interakt Template ${templateName} Error]`, JSON.stringify(data));
      return { success: false, error: data?.message || `Interakt returned HTTP ${response.status}` };
    }

    console.log(`[Interakt Template SENT] To: ${countryCode}${phoneNumber}, Template: ${templateName}, ID: ${data.id}`);
    return { success: true, messageId: data.id };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown network error';
    console.error(`[Interakt Template ${templateName} Network Error]`, errorMsg);
    return { success: false, error: errorMsg };
  }
}


// ─── Utility: Log WhatsApp activity to DB ───
async function logWhatsAppActivity(academyId: string, leadId: string | null, _type: string, content: string) {
  if (leadId) {
    try {
      await supabaseAdmin.from('lead_activities').insert([{
        lead_id: leadId,
        academy_id: academyId,
        activity_type: 'WHATSAPP_SENT',
        content
      }]);
    } catch (err) {
      console.error('[WhatsApp Logging Error]', err);
    } // Don't throw on logging failure
  }
}

async function logWhatsAppFailure(academyId: string, type: string, phone: string, error: string) {
  try {
    await supabaseAdmin.from('alerts').insert([{
      academy_id: academyId,
      type: 'WHATSAPP_FAILURE',
      severity: 'MEDIUM',
      content: `Failed to send ${type} to ${phone}: ${error}`
    }]);
  } catch {
    // Ignore alert logging failures
  }
}

// ═══════════════════════════════════════════════════
// TRIGGER FUNCTIONS (called by routes & crons)
// ═══════════════════════════════════════════════════

/**
 * Trigger: Send message via DB template + Meta API
 * Used for template-based messages stored in message_templates table
 */
export async function sendWhatsAppViaTemplate(
  academyId: string, 
  type: 'NEW_LEAD' | 'DEMO_REMINDER' | 'PAYMENT_REMINDER', 
  phone: string, 
  variables: any
) {
  try {
    const message = await TemplateService.getFormattedMessage(academyId, type, variables);
    if (!message) {
      return { success: false, error: `Template for ${type} not found` };
    }

    console.log(`[WhatsApp LOG]: Sending ${type} to ${phone}`);
    const result = await sendWhatsAppMessage(phone, message);

    if (result.success) {
      await logWhatsAppActivity(academyId, variables.lead_id || null, type, `Automated ${type} message sent to ${phone}`);
    } else {
      await logWhatsAppFailure(academyId, type, phone, result.error || 'Unknown');
    }

    return { success: result.success, message };
  } catch (err: any) {
    console.error(`[WhatsApp Error - ${type}]:`, err.message);
    await logWhatsAppFailure(academyId, type, phone, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Trigger: New Lead Created → Welcome WhatsApp to parent
 */
export async function triggerNewLeadWhatsApp(leadId: string) {
  const { data: lead } = await supabaseAdmin
    .from('leads')
    .select('*, academies(academy_name)')
    .eq('id', leadId)
    .single();

  if (!lead) return;

  const academyName = (lead.academies as any)?.academy_name || DEFAULT_ACADEMY_NAME;
  
  // 1. Custom Interakt Template check
  const templateName = process.env.INTERAKT_TEMPLATE_NEW_LEAD || '';
  if (INTERAKT_API_KEY && templateName) {
    const result = await sendInteraktTemplateDirect(
      lead.phone,
      templateName,
      [lead.parent_name, academyName, lead.student_name]
    );
    if (result.success) {
      await logWhatsAppActivity(lead.academy_id, lead.id, 'NEW_LEAD_WELCOME', `Welcome template (${templateName}) sent to ${lead.phone}`);
      return result;
    } else {
      await logWhatsAppFailure(lead.academy_id, 'NEW_LEAD', lead.phone, result.error || 'Unknown');
    }
  }

  // Try DB template first, fallback to hardcoded welcome
  const result = await sendWhatsAppViaTemplate(
    lead.academy_id, 'NEW_LEAD', lead.phone,
    { parent_name: lead.parent_name, academy_name: academyName, lead_id: lead.id }
  );

  if (result.success) return result;

  // Fallback: send direct text if no template exists
  const msg = `Hi ${lead.parent_name}! 👋\n\nThank you for registering your interest with ${academyName}!\n\nWe're excited to help ${lead.student_name} start their chess journey. Our team will reach out to you shortly to schedule a free demo session.\n\n♟️ ${academyName}`;
  const resultFallback = await sendWhatsAppMessage(lead.phone, msg);
  if (resultFallback.success) {
    await logWhatsAppActivity(lead.academy_id, lead.id, 'NEW_LEAD_WELCOME', `Welcome message sent to ${lead.phone} (Fallback)`);
  }
  return { success: true, message: msg };
}

/**
 * Trigger: 24hr Auto-Follow-Up for uncontacted leads
 * Called by cron job
 */
export async function triggerAutoFollowUp(leadId: string) {
  const { data: lead } = await supabaseAdmin
    .from('leads')
    .select('*, academies(academy_name)')
    .eq('id', leadId)
    .single();

  if (!lead) return;

  const academyName = (lead.academies as any)?.academy_name || DEFAULT_ACADEMY_NAME;

  // 1. Custom Interakt Template check
  const templateName = process.env.INTERAKT_TEMPLATE_AUTO_FOLLOWUP || '';
  if (INTERAKT_API_KEY && templateName) {
    const result = await sendInteraktTemplateDirect(
      lead.phone,
      templateName,
      [lead.parent_name, academyName, lead.student_name]
    );
    if (result.success) {
      await logWhatsAppActivity(lead.academy_id, lead.id, 'AUTO_FOLLOWUP', `Auto follow-up template (${templateName}) sent to ${lead.phone}`);
    } else {
      await logWhatsAppFailure(lead.academy_id, 'AUTO_FOLLOWUP', lead.phone, result.error || 'Unknown');
    }
  } else {
    // Send to lead: "Book a slot" nudge
    const leadMsg = `Hi ${lead.parent_name}! 👋\n\nThis is a reminder from ${academyName}. We noticed you registered your interest for ${lead.student_name}'s chess journey.\n\nPlease choose a convenient time slot for a free demo session by replying to this message or calling us.\n\n📞 We'd love to hear from you!\n\n♟️ ${academyName}`;
    
    const result = await sendWhatsAppMessage(lead.phone, leadMsg);
    if (result.success) {
      await logWhatsAppActivity(lead.academy_id, lead.id, 'AUTO_FOLLOWUP', `24hr auto follow-up sent to ${lead.phone}`);
    }
  }

  // Notify admin
  await sendAdminNotification(
    `🔔 *Uncontacted Lead Alert*\n\n` +
    `Lead *${lead.student_name}* (Parent: ${lead.parent_name}) has not been contacted in 24 hours.\n` +
    `📞 Phone: ${lead.phone}\n` +
    `📋 Source: ${lead.source || 'Direct'}\n\n` +
    `Please assign a coach and follow up immediately.`
  );
}

/**
 * Trigger: Demo Reminder → Send to LEAD
 */
export async function triggerDemoWhatsApp(demoId: string, type: 'NEW_LEAD' | 'DEMO_REMINDER') {
  const { data: demo } = await supabaseAdmin
    .from('demos')
    .select('*, leads(*, academies(academy_name))')
    .eq('id', demoId)
    .single();

  if (!demo || !demo.leads) return;

  const lead = demo.leads as any;
  const academyName = lead.academies?.academy_name || DEFAULT_ACADEMY_NAME;
  const demoTime = new Date(demo.demo_time).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
  });

  if (type === 'DEMO_REMINDER') {
    // 1. Custom Interakt Template check
    const templateName = process.env.INTERAKT_TEMPLATE_DEMO_REMINDER || '';
    if (INTERAKT_API_KEY && templateName) {
      const result = await sendInteraktTemplateDirect(
        lead.phone,
        templateName,
        [lead.parent_name, lead.student_name, demoTime, demo.demo_link || '', academyName]
      );
      if (result.success) {
        await logWhatsAppActivity(lead.academy_id, lead.id, 'DEMO_REMINDER', `Demo reminder template (${templateName}) sent to ${lead.phone}`);
        return result;
      } else {
        await logWhatsAppFailure(lead.academy_id, 'DEMO_REMINDER', lead.phone, result.error || 'Unknown');
      }
    }

    const msg = `Hi ${lead.parent_name}! 🎯\n\n` +
      `This is a reminder that ${lead.student_name}'s chess demo session is coming up!\n\n` +
      `📅 *${demoTime}*\n` +
      (demo.demo_link ? `🔗 Link: ${demo.demo_link}\n` : '') +
      `\nPlease ensure ${lead.student_name} is ready. Looking forward to it!\n\n♟️ ${academyName}`;
    
    const result = await sendWhatsAppMessage(lead.phone, msg);
    if (result.success) {
        await logWhatsAppActivity(lead.academy_id, lead.id, 'DEMO_REMINDER', `Demo reminder sent for demo at ${demoTime}`);
    }
    return result;
  } else {
    // NEW_LEAD type — welcome + demo scheduled confirmation
    // 1. Custom Interakt Template check
    const templateName = process.env.INTERAKT_TEMPLATE_DEMO_CONFIRMATION || '';
    if (INTERAKT_API_KEY && templateName) {
      const result = await sendInteraktTemplateDirect(
        lead.phone,
        templateName,
        [lead.parent_name, lead.student_name, academyName, demoTime]
      );
      if (result.success) {
        await logWhatsAppActivity(lead.academy_id, lead.id, 'NEW_LEAD_WELCOME', `Demo confirmation template (${templateName}) sent to ${lead.phone}`);
        return result;
      } else {
        await logWhatsAppFailure(lead.academy_id, 'DEMO_CONFIRMATION', lead.phone, result.error || 'Unknown');
      }
    }

    const result = await sendWhatsAppViaTemplate(
      lead.academy_id, 'NEW_LEAD', lead.phone,
      { parent_name: lead.parent_name, student_name: lead.student_name, academy_name: academyName, demo_link: demo.demo_link || '', lead_id: lead.id }
    );

    if (result.success) return result;

    const msg = `Hi ${lead.parent_name}! 🎉\n\nGreat news! A demo session has been scheduled for ${lead.student_name} at ${academyName}.\n\n📅 ${demoTime}\n\nWe look forward to seeing ${lead.student_name}!\n\n♟️ ${academyName}`;
    return sendWhatsAppMessage(lead.phone, msg);
  }
}

/**
 * Trigger: Demo Reminder → Send to COACH
 */
export async function triggerCoachDemoReminder(demoId: string) {
  const { data: demo } = await supabaseAdmin
    .from('demos')
    .select('*, leads(student_name, parent_name), coaches(name, phone)')
    .eq('id', demoId)
    .single();

  if (!demo || !demo.coaches) return;

  const coach = demo.coaches as any;
  const lead = demo.leads as any;
  
  if (!coach.phone) {
    console.log(`[WhatsApp] Coach ${coach.name} has no phone number, skipping reminder`);
    return;
  }

  const demoTime = new Date(demo.demo_time).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
  });

  // 1. Custom Interakt Template check
  const templateName = process.env.INTERAKT_TEMPLATE_COACH_DEMO_REMINDER || '';
  if (INTERAKT_API_KEY && templateName) {
    const result = await sendInteraktTemplateDirect(
      coach.phone,
      templateName,
      [coach.name, lead?.student_name || 'Unknown', lead?.parent_name || 'Unknown', demoTime, demo.demo_link || '', demo.notes || '']
    );
    if (result.success) return result;
  }

  const msg = `Hi Coach ${coach.name}! 📋\n\n` +
    `You have an upcoming demo session:\n\n` +
    `👤 Student: *${lead?.student_name || 'Unknown'}*\n` +
    `👨‍👩‍👦 Parent: ${lead?.parent_name || 'Unknown'}\n` +
    `📅 Time: *${demoTime}*\n` +
    (demo.demo_link ? `🔗 Link: ${demo.demo_link}\n` : '') +
    (demo.notes ? `📝 Notes: ${demo.notes}\n` : '') +
    `\nPlease be prepared. Good luck! ♟️`;

  return sendWhatsAppMessage(coach.phone, msg);
}

/**
 * Trigger: Payment Reminder → Send to student/parent
 */
export async function triggerPaymentReminderWhatsApp(paymentId: string) {
  const { data: payment } = await supabaseAdmin
    .from('payments')
    .select('*, students(name, phone, parent_name, academy_id, academies(academy_name))')
    .eq('id', paymentId)
    .single();

  if (!payment || !payment.students) return;

  const student = payment.students as any;
  const academyName = student.academies?.academy_name || DEFAULT_ACADEMY_NAME;
  const dueDate = new Date(payment.due_date).toLocaleDateString('en-IN');

  // 1. Custom Interakt Template check
  const templateName = process.env.INTERAKT_TEMPLATE_PAYMENT_REMINDER || '';
  if (INTERAKT_API_KEY && templateName) {
    const result = await sendInteraktTemplateDirect(
      student.phone || '',
      templateName,
      [student.parent_name || 'Parent', String(payment.amount), student.name, academyName, dueDate]
    );
    if (result.success) {
      await logWhatsAppActivity(student.academy_id, null, 'PAYMENT_REMINDER', `Payment reminder template (${templateName}) sent to ${student.phone}`);
      return result;
    } else {
      await logWhatsAppFailure(student.academy_id, 'PAYMENT_REMINDER', student.phone || '', result.error || 'Unknown');
    }
  }

  const msg = `Hi ${student.parent_name || 'Parent'}! 💰\n\n` +
    `This is a friendly reminder that a payment of *₹${payment.amount}* for ${student.name}'s classes at ${academyName} is due on *${dueDate}*.\n\n` +
    `Please arrange the payment at your earliest convenience.\n\n♟️ ${academyName}`;
  return sendWhatsAppMessage(student.phone || '', msg);
}

/**
 * Trigger: Automated Invoice → Send to student/parent with Swipe Link
 */
export async function triggerInvoiceWhatsApp(paymentId: string) {
  const { data: payment } = await supabaseAdmin
    .from('payments')
    .select('*, students(name, phone, parent_name, academy_id, academies(academy_name))')
    .eq('id', paymentId)
    .single();

  if (!payment || !payment.students) return;

  const student = payment.students as any;
  const academyName = student.academies?.academy_name || DEFAULT_ACADEMY_NAME;
  const monthName = new Date(payment.due_date).toLocaleString('default', { month: 'long', year: 'numeric' });

  // 1. Custom Interakt Template check
  const templateName = process.env.INTERAKT_TEMPLATE_INVOICE || '';
  if (INTERAKT_API_KEY && templateName) {
    const result = await sendInteraktTemplateDirect(
      student.phone || '',
      templateName,
      [student.parent_name, student.name, monthName, String(payment.session_count || 'N/A'), String(payment.amount), payment.invoice_url || '', academyName]
    );
    if (result.success) {
      await logWhatsAppActivity(student.academy_id, null, 'INVOICE_SENT', `Invoice template (${templateName}) sent to ${student.phone}`);
      return result;
    } else {
      await logWhatsAppFailure(student.academy_id, 'INVOICE_SENT', student.phone || '', result.error || 'Unknown');
    }
  }

  const msg = `Hi ${student.parent_name}! 👋\n\n` +
    `Your invoice for ${student.name}'s chess sessions in *${monthName}* is ready.\n\n` +
    `📊 *Details:*\n` +
    `• Sessions Completed: ${payment.session_count || 'N/A'}\n` +
    `• Amount Due: *₹${payment.amount}*\n\n` +
    `🔗 *Payment Link:* ${payment.invoice_url}\n\n` +
    `Please complete the payment using the link above and *kindly share a screenshot here* once done for our records. 🙏\n\n` +
    `Thank you!\n♟️ ${academyName}`;

  return sendWhatsAppMessage(student.phone || '', msg);
}

/**
 * Send notification to admin's WhatsApp
 */
export async function sendAdminNotification(message: string) {
  if (!ADMIN_WHATSAPP_NUMBER) {
    console.log(`[Admin Notification MOCK] ${message}`);
    return { success: true };
  }
  return sendWhatsAppMessage(ADMIN_WHATSAPP_NUMBER, message);
}

/**
 * Trigger: Daily digest for admin — called by daily cron
 */
export async function triggerDailyDigest(academyId: string) {
  // Fetch pending follow-ups
  const { data: pendingFollowUps } = await supabaseAdmin
    .from('leads')
    .select('student_name, parent_name, phone, next_follow_up_at')
    .eq('academy_id', academyId)
    .not('stage', 'in', '("CONVERTED","LOST")')
    .not('next_follow_up_at', 'is', null)
    .lte('next_follow_up_at', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())
    .order('next_follow_up_at', { ascending: true });

  // Fetch unassigned leads
  const { data: unassigned } = await supabaseAdmin
    .from('leads')
    .select('student_name, parent_name')
    .eq('academy_id', academyId)
    .is('assigned_coach_id', null)
    .not('stage', 'in', '("CONVERTED","LOST")');

  // Fetch today's demos
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
  
  const { data: todayDemos } = await supabaseAdmin
    .from('demos')
    .select('demo_time, leads(student_name), coaches(name)')
    .eq('academy_id', academyId)
    .eq('status', 'SCHEDULED')
    .gte('demo_time', todayStart.toISOString())
    .lte('demo_time', todayEnd.toISOString());

  // Build digest message
  let digest = `📊 *Daily CRM Digest — ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}*\n\n`;

  // Follow-ups section
  if (pendingFollowUps && pendingFollowUps.length > 0) {
    digest += `📞 *Pending Follow-ups (${pendingFollowUps.length}):*\n`;
    pendingFollowUps.slice(0, 5).forEach((f, i) => {
      const time = f.next_follow_up_at ? new Date(f.next_follow_up_at).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : 'ASAP';
      digest += `${i + 1}. ${f.student_name} (${f.parent_name}) — ${time}\n`;
    });
    if (pendingFollowUps.length > 5) digest += `   ...and ${pendingFollowUps.length - 5} more\n`;
    digest += '\n';
  }

  // Unassigned leads
  if (unassigned && unassigned.length > 0) {
    digest += `⚠️ *Unassigned Leads (${unassigned.length}):*\n`;
    unassigned.slice(0, 3).forEach((u, i) => {
      digest += `${i + 1}. ${u.student_name} (${u.parent_name})\n`;
    });
    digest += '\n';
  }

  // Today's demos
  if (todayDemos && todayDemos.length > 0) {
    digest += `🎯 *Today's Demos (${todayDemos.length}):*\n`;
    todayDemos.forEach((d: any, i) => {
      const time = new Date(d.demo_time).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      digest += `${i + 1}. ${d.leads?.student_name || 'Unknown'} with Coach ${d.coaches?.name || 'TBA'} at ${time}\n`;
    });
    digest += '\n';
  }

  if (!pendingFollowUps?.length && !unassigned?.length && !todayDemos?.length) {
    digest += `✅ All clear! No pending items today.\n`;
  }

  digest += `\n🚀 AcademyFlow`;

  await sendAdminNotification(digest);
}
