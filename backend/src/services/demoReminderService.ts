// ══════════════════════════════════════════════════════════════════════
// backend/src/services/demoReminderService.ts
//
// PURPOSE: Send WhatsApp reminders at 24h, 1h, and 15min before demos.
//
// DUPLICATE PREVENTION STRATEGY:
//   The boolean columns (reminder_24h_sent, reminder_1h_sent,
//   reminder_15min_sent) are set to TRUE *before* the WhatsApp call.
//   If the API call fails after the flag is set, the reminder is
//   silently skipped on the next cron tick. This is the intentional
//   trade-off: one missed reminder is acceptable; a flood of duplicates
//   (e.g. if the cron restarts mid-tick) is not.
//
// TIME WINDOWS (absorb +-15min cron jitter):
//   24h  window: 1410 to 1470 min away (23h30m to 24h30m)
//   1h   window:   55 to   70 min away
//   15m  window:   12 to   20 min away
//
// WRAPS: WhatsApp utils (sendWhatsAppMessage) -- does NOT replace them.
// ══════════════════════════════════════════════════════════════════════

import { sendWhatsAppMessage } from '../utils/whatsapp';
import { supabase }            from '../config/supabase';

// -- IST date formatter ------------------------------------------------
function formatIST(dateString: string): string {
  return new Date(dateString).toLocaleString('en-IN', {
    timeZone:  'Asia/Kolkata',
    weekday:   'long',
    day:       'numeric',
    month:     'long',
    year:      'numeric',
    hour:      '2-digit',
    minute:    '2-digit',
    hour12:    true,
  });
}

// -- Message builders --------------------------------------------------
type ReminderKey = 'parent_24h' | 'parent_1h' | 'parent_15m' | 'coach_24h' | 'coach_1h';

function buildMessage(demo: any, type: ReminderKey): string {
  const dateStr  = formatIST(demo.scheduled_at);
  const meetInfo = demo.meeting_link
    ? `\n Join: ${demo.meeting_link}`
    : '\n In-person at the academy';
  const coach    = (demo.coach_name as string) ?? 'Your Coach';

  const templates: Record<ReminderKey, string> = {
    parent_24h:
      `Hello ${demo.parent_name ?? 'Parent'}!\n\n` +
      `Reminder: ${demo.student_name}'s chess demo is scheduled for ` +
      `tomorrow -- ${dateStr}\nCoach: ${coach}${meetInfo}\n\n` +
      `Please ensure your child is ready 5 minutes early.\n\n` +
      `Reply CONFIRM to confirm or RESCHEDULE if you need another time.`,

    parent_1h:
      `Starting in 1 hour!\n\n` +
      `${demo.student_name}'s chess demo with Coach ${coach}\n` +
      `Time: ${dateStr}${meetInfo}`,

    parent_15m:
      `15 minutes to go!\n\n` +
      `${demo.student_name}'s chess demo is starting soon.${meetInfo}`,

    coach_24h:
      `Tomorrow's Demo -- Please Review\n\n` +
      `Student: ${demo.student_name} (Age ${demo.student_age ?? '?'})\n` +
      `Level: ${demo.student_current_level ?? 'Unknown'}\n` +
      `Language: ${demo.preferred_language ?? 'English'}\n` +
      `Goals: ${demo.student_goals ?? 'Not specified'}\n` +
      `Time: ${dateStr}${meetInfo}\n\n` +
      `Parent: ${demo.parent_name} (${demo.parent_phone})\n` +
      `Notes: ${demo.special_notes ?? 'None'}`,

    coach_1h:
      `Demo in 1 hour:\n` +
      `${demo.student_name} | ${demo.student_current_level ?? 'Unknown'} | ${dateStr}${meetInfo}`,
  };

  return templates[type] ?? '';
}

// -- Core processor ----------------------------------------------------
export async function processReminders(): Promise<void> {
  const now         = new Date();
  const lookAheadMs = 25 * 60 * 60 * 1000; // fetch up to 25h ahead (covers 24h window)

  const { data: demos, error } = await supabase
    .from('demo_sessions')
    .select(`
      id, scheduled_at, student_name, student_age,
      student_current_level, student_goals, preferred_language,
      parent_name, parent_phone, meeting_link,
      reminder_24h_sent, reminder_1h_sent, reminder_15min_sent,
      coach:users!coach_id(full_name, phone)
    `)
    .eq('status', 'scheduled')
    .gte('scheduled_at', now.toISOString())
    .lte('scheduled_at', new Date(now.getTime() + lookAheadMs).toISOString());

  if (error) {
    console.error('[DemoReminder] Fetch error:', error.message);
    return;
  }
  if (!demos || demos.length === 0) return;

  let sentCount = 0;

  for (const demo of demos) {
    const demoTime     = new Date(demo.scheduled_at as string);
    const minutesUntil = (demoTime.getTime() - now.getTime()) / 60_000;

    const coachData  = Array.isArray(demo.coach) ? demo.coach[0] : demo.coach;
    const coachName  = (coachData as any)?.name ?? (coachData as any)?.full_name ?? 'Your Coach';
    const coachPhone = (coachData as any)?.phone as string | undefined;
    const enriched   = { ...demo, coach_name: coachName };

    // -- 24-Hour reminder (window: 23h30m to 24h30m) ------------------
    if (!demo.reminder_24h_sent && minutesUntil >= 1410 && minutesUntil <= 1470) {
      // Set flag BEFORE sending -- prevents duplicates even if send fails
      await supabase
        .from('demo_sessions')
        .update({ reminder_24h_sent: true })
        .eq('id', demo.id);

      if (demo.parent_phone) {
        await sendWhatsAppMessage(demo.parent_phone as string, buildMessage(enriched, 'parent_24h'))
          .catch((e: Error) => console.error('[Reminder 24h Parent]', demo.id, e.message));
      }
      if (coachPhone) {
        await sendWhatsAppMessage(coachPhone, buildMessage(enriched, 'coach_24h'))
          .catch((e: Error) => console.error('[Reminder 24h Coach]', demo.id, e.message));
      }
      sentCount++;
    }

    // -- 1-Hour reminder (window: 55 to 70 min) -----------------------
    if (!demo.reminder_1h_sent && minutesUntil >= 55 && minutesUntil <= 70) {
      await supabase
        .from('demo_sessions')
        .update({ reminder_1h_sent: true })
        .eq('id', demo.id);

      if (demo.parent_phone) {
        await sendWhatsAppMessage(demo.parent_phone as string, buildMessage(enriched, 'parent_1h'))
          .catch((e: Error) => console.error('[Reminder 1h Parent]', demo.id, e.message));
      }
      if (coachPhone) {
        await sendWhatsAppMessage(coachPhone, buildMessage(enriched, 'coach_1h'))
          .catch((e: Error) => console.error('[Reminder 1h Coach]', demo.id, e.message));
      }
      sentCount++;
    }

    // -- 15-Minute reminder (window: 12 to 20 min) --------------------
    if (!demo.reminder_15min_sent && minutesUntil >= 12 && minutesUntil <= 20) {
      await supabase
        .from('demo_sessions')
        .update({ reminder_15min_sent: true })
        .eq('id', demo.id);

      if (demo.parent_phone) {
        await sendWhatsAppMessage(demo.parent_phone as string, buildMessage(enriched, 'parent_15m'))
          .catch((e: Error) => console.error('[Reminder 15m]', demo.id, e.message));
      }
      sentCount++;
    }
  }

  if (sentCount > 0) {
    console.log(`[DemoReminder] Scanned ${demos.length} demos -- sent ${sentCount} reminders`);
  }
}
