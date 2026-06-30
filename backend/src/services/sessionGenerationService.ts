// ══════════════════════════════════════════════════════════════════════
// backend/src/services/sessionGenerationService.ts
//
// PURPOSE:
//   Automatically generate PENDING attendance sessions for active batches
//   for a target month (e.g. next calendar month).
//
// DESIGN DECISIONS:
//   1. IDEMPOTENT: Fetches existing sessions upfront to prevent duplicate scheduling.
//   2. TIMEZONE INTEGRITY: Parses time_slots and constructs ISO timestamps 
//      with Indian Standard Time (+05:30) offset.
//   3. FALLBACK: Sensible defaults (18:00 - 19:00) if a batch's time slot is missing/unparseable.
// ══════════════════════════════════════════════════════════════════════

import { format } from 'date-fns';
import { supabase } from '../config/supabase';

const DAY_MAP: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6
};

interface ParsedTime {
  hour: number;
  minute: number;
}

/**
 * Parses an individual time part (e.g. "5:00 PM" or "17:00")
 */
function parseTimePart(timeStr: string): ParsedTime | null {
  const match = timeStr.trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const ampm = match[3];
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  return { hour: h, minute: m };
}

/**
 * Parses time_slot string (e.g. "17:00 - 18:30" or "5:00 PM - 6:00 PM")
 */
function parseTimeSlot(timeSlot: string): { start: ParsedTime; end: ParsedTime } {
  const defaultStart = { hour: 18, minute: 0 };
  const defaultEnd = { hour: 19, minute: 0 };
  
  if (!timeSlot) return { start: defaultStart, end: defaultEnd };
  
  const parts = timeSlot.split('-').map(p => p.trim());
  const startParsed = parseTimePart(parts[0]);
  if (!startParsed) return { start: defaultStart, end: defaultEnd };
  
  let endParsed = parts[1] ? parseTimePart(parts[1]) : null;
  if (!endParsed) {
    let endHour = startParsed.hour + 1;
    let endMin = startParsed.minute;
    if (endHour >= 24) {
      endHour = 23;
      endMin = 59;
    }
    endParsed = { hour: endHour, minute: endMin };
  }
  
  return { start: startParsed, end: endParsed };
}

/**
 * Automatically creates pending sessions for all active batches for the given target month.
 *
 * @param targetYearMonth Format: "YYYY-MM"
 * @param academyId Optional filter for a specific academy
 */
export async function generateSessionsForMonth(
  targetYearMonth: string,
  academyId?: string
): Promise<{ batchesProcessed: number; sessionsCreated: number }> {
  console.log(`[SessionGen] Running generation for ${targetYearMonth} (Academy Filter: ${academyId || 'None'})...`);
  
  const [year, month] = targetYearMonth.split('-').map(Number);
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    throw new Error('Invalid targetYearMonth format. Must be YYYY-MM');
  }

  // 1. Get all dates of the target month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0); // Last day of month
  const daysInMonth: Date[] = [];
  
  let dateCursor = new Date(startDate);
  while (dateCursor <= endDate) {
    daysInMonth.push(new Date(dateCursor));
    dateCursor.setDate(dateCursor.getDate() + 1);
  }

  // 2. Fetch active batches
  let batchesQuery = supabase
    .from('batches')
    .select('id, name, days, time_slot, coach_id, academy_id')
    .eq('is_active', true);

  if (academyId) {
    batchesQuery = batchesQuery.eq('academy_id', academyId);
  }

  const { data: batches, error: fetchErr } = await batchesQuery;
  if (fetchErr) {
    console.error('[SessionGen] Failed to fetch batches:', fetchErr.message);
    return { batchesProcessed: 0, sessionsCreated: 0 };
  }

  let totalSessionsCreated = 0;
  let batchesProcessed = 0;

  for (const batch of batches || []) {
    const batchDays: string[] = Array.isArray(batch.days) ? batch.days : [];
    if (batchDays.length === 0) continue;

    // Map batch day names to JS getDay() indices
    const targetDayNums = batchDays
      .map(d => DAY_MAP[d.trim()] ?? DAY_MAP[d.trim().toLowerCase()])
      .filter((n): n is number => n !== undefined);

    const matchingDates = daysInMonth.filter(d => targetDayNums.includes(d.getDay()));
    if (matchingDates.length === 0) continue;

    batchesProcessed++;

    // Fetch existing sessions in target month range for this batch to ensure idempotency
    const startOfMonthISO = new Date(year, month - 1, 1, 0, 0, 0).toISOString();
    const endOfMonthISO = new Date(year, month, 0, 23, 59, 59).toISOString();

    const { data: existingSessions } = await supabase
      .from('attendance_sessions')
      .select('started_at')
      .eq('batch_id', batch.id)
      .gte('started_at', startOfMonthISO)
      .lte('started_at', endOfMonthISO);

    const existingStarts = new Set((existingSessions || []).map(s => s.started_at));
    const sessionsToInsert: any[] = [];

    const { start, end } = parseTimeSlot(batch.time_slot || '');

    for (const matchingDate of matchingDates) {
      const dateStr = format(matchingDate, 'yyyy-MM-dd');
      
      // Calculate IST ISO times
      const startedAt = new Date(`${dateStr}T${String(start.hour).padStart(2, '0')}:${String(start.minute).padStart(2, '0')}:00+05:30`).toISOString();
      const expiresAt = new Date(`${dateStr}T${String(end.hour).padStart(2, '0')}:${String(end.minute).padStart(2, '0')}:00+05:30`).toISOString();

      if (existingStarts.has(startedAt)) {
        continue;
      }

      sessionsToInsert.push({
        academy_id: batch.academy_id,
        batch_id: batch.id,
        coach_id: batch.coach_id || null,
        topic: 'Regular Batch Class',
        session_pin: Math.floor(100000 + Math.random() * 900000).toString(),
        is_active: false,
        status: 'PENDING',
        started_at: startedAt,
        expires_at: expiresAt,
      });
    }

    if (sessionsToInsert.length > 0) {
      const { error: insertErr } = await supabase
        .from('attendance_sessions')
        .insert(sessionsToInsert);

      if (insertErr) {
        console.error(`[SessionGen] Failed to insert sessions for batch ${batch.name}:`, insertErr.message);
      } else {
        totalSessionsCreated += sessionsToInsert.length;
      }
    }
  }

  console.log(`[SessionGen] Completed: Processed ${batchesProcessed} batches, created ${totalSessionsCreated} sessions.`);
  return { batchesProcessed, sessionsCreated: totalSessionsCreated };
}
