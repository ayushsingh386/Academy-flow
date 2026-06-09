import { supabase } from '../config/supabase';
import { sendWhatsAppTemplate } from '../utils/whatsapp';
import { appendReminderLogToSheet } from './gsheets-reminders';
import { formatInTimeZone } from 'date-fns-tz';

export type ReminderType = '7_days' | '3_days' | 'due_today' | 'overdue';

function getTargetDate(type: ReminderType): string {
  const timeZone = 'Asia/Kolkata';
  const now = new Date();
  const offset = { '7_days': 7, '3_days': 3, 'due_today': 0, 'overdue': -1 };
  
  if (type === 'overdue') {
    return formatInTimeZone(now, timeZone, 'yyyy-MM-dd');
  }
  
  const target = new Date(now);
  target.setDate(target.getDate() + offset[type]);
  return formatInTimeZone(target, timeZone, 'yyyy-MM-dd');
}

export async function runFeeReminders(): Promise<void> {
  const timeZone = 'Asia/Kolkata';
  const todayStr = formatInTimeZone(new Date(), timeZone, 'yyyy-MM-dd');
  const types: ReminderType[] = ['7_days', '3_days', 'due_today', 'overdue'];

  for (const reminderType of types) {
    let query = supabase
      .from('student_enrollments')
      .select('*')
      .eq('fee_paid', false);

    if (reminderType === 'overdue') {
      query = query.lt('fee_due_date', todayStr);
    } else {
      query = query.eq('fee_due_date', getTargetDate(reminderType));
    }

    const { data: students, error } = await query;
    if (error) {
      console.error(`[Fee Reminder Cron] Query error for type ${reminderType}:`, error.message);
      continue;
    }
    if (!students || students.length === 0) continue;

    for (const student of students) {
      // Skip if already sent this reminder type today
      const todayISTStart = `${todayStr}T00:00:00+05:30`;
      
      const { data: existing } = await supabase
        .from('fee_reminder_logs')
        .select('id')
        .eq('enrollment_id', student.id)
        .eq('reminder_type', reminderType)
        .gte('sent_at', todayISTStart)
        .maybeSingle();

      if (existing) {
        console.log(`[Fee Reminder Cron] Skipping ${student.student_name} (${reminderType}) - already sent today.`);
        continue;
      }
      if (!student.mobile) continue;

      const templateName = {
        '7_days': process.env.WHATSAPP_TEMPLATE_REMINDER_7D,
        '3_days': process.env.WHATSAPP_TEMPLATE_REMINDER_3D,
        'due_today': process.env.WHATSAPP_TEMPLATE_REMINDER_DUE,
        'overdue': process.env.WHATSAPP_TEMPLATE_REMINDER_OD,
      }[reminderType];

      if (!templateName) {
        console.error(`[Fee Reminder Cron] Missing template environment variable for type: ${reminderType}`);
        continue;
      }

      const parameters = buildParameters(reminderType, student);

      let status: 'sent' | 'failed' = 'sent';
      let messageId = '';
      let errorMsg = '';

      try {
        const result = await sendWhatsAppTemplate(
          student.mobile,
          templateName,
          'en',
          [{ type: 'body', parameters }]
        );

        if (result.success) {
          messageId = result.messageId || '';
        } else {
          status = 'failed';
          errorMsg = result.error || 'WhatsApp template call failed';
        }
      } catch (err: any) {
        status = 'failed';
        errorMsg = err.message;
      }

      // Log to Supabase
      const { data: log, error: logError } = await supabase
        .from('fee_reminder_logs')
        .insert({
          academy_id: student.academy_id,
          enrollment_id: student.id,
          student_name: student.student_name,
          mobile: student.mobile,
          reminder_type: reminderType,
          whatsapp_message_id: messageId || null,
          status,
          error_message: errorMsg || null,
        })
        .select()
        .single();

      if (logError) {
        console.error('[Fee Reminder Cron] Failed to save log to Supabase:', logError.message);
      }

      // Sync log to Google Sheets (non-blocking)
      if (log) {
        const logWithDetails = {
          ...log,
          program: student.program,
          fee_amount: student.fee_amount,
          fee_due_date: student.fee_due_date,
        };
        appendReminderLogToSheet(logWithDetails).catch(console.error);
      }
    }
  }
}

export function buildParameters(type: ReminderType, student: any) {
  const fmt = (d: string) => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const dateObj = new Date(year, month, day);
      return dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return d;
  };

  const p = (text: string) => ({ type: 'text' as const, text });

  switch (type) {
    case '7_days':
      return [
        p(student.student_name),
        p(String(student.fee_amount)),
        p(student.program),
        p(fmt(student.fee_due_date)),
      ];
    case '3_days':
      return [
        p(student.student_name),
        p(student.program),
        p(String(student.fee_amount)),
        p(fmt(student.fee_due_date)),
      ];
    case 'due_today':
      return [
        p(student.student_name),
        p(String(student.fee_amount)),
        p(student.program),
      ];
    case 'overdue':
      return [
        p(student.student_name),
        p(String(student.fee_amount)),
        p(student.program),
        p(fmt(student.fee_due_date)),
        p(process.env.ADMIN_WHATSAPP_NUMBER || 'YOUR_CONTACT_NUMBER'),
      ];
  }
}
