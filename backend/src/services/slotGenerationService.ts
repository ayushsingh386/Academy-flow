// ══════════════════════════════════════════════════════════════════════
// backend/src/services/slotGenerationService.ts
//
// PURPOSE:
//   Generate coach_available_slots 14 days ahead from coach_availability.
//   Filters out class slots, respects date overrides, and never overwrites
//   already-booked slots (idempotent via unique constraint).
//
// DATA FLOW:
//   coach_availability (weekly schedule) ──► generate ──► coach_available_slots
//   coach_availability_overrides (blocked dates) ─────► filter during generate
//
// DESIGN DECISIONS:
//   1. ASYNC, non-blocking: called fire-and-forget after template saves
//   2. IDEMPOTENT: upsert on (coach_id, slot_start) unique constraint
//   3. IST→UTC: uses date-fns-tz.fromZonedTime for correct DST handling
//   4. BOOKED SLOTS: fetched upfront and skipped — never overwritten
//   5. EXPERTISE MATCH: slot generation is neutral — scoring happens at query time
//
// date-fns chosen over moment.js: tree-shakeable, actively maintained,
//   zero mutation by default, ~30KB vs moment's 68KB.
// ══════════════════════════════════════════════════════════════════════

import { addDays, format, isBefore, getDay } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';
import { supabase } from '../config/supabase';

const GENERATE_DAYS_AHEAD = 14;
const COACH_TIMEZONE = 'Asia/Kolkata';

interface AvailabilitySlot {
  start_time: string;   // "HH:MM:SS"
  end_time: string;
  is_class: boolean;
  is_available: boolean;
}

interface OverrideEntry {
  override_date: string; // "YYYY-MM-DD"
  override_type: 'blocked' | 'extra_slot';
  slot_start: string | null;
  slot_end: string | null;
}

interface SlotToInsert {
  academy_id: string;
  coach_id: string;
  slot_date: string;
  slot_start: string;   // UTC ISO
  slot_end: string;
  slot_status: 'available';
  version: number;
}

/**
 * Build a Date with the given "HH:MM:SS" time applied to the given date.
 * The result is a "local" date object — not yet timezone-converted.
 */
function applyTimeToDate(date: Date, timeString: string): Date {
  const [hours, minutes] = timeString.split(':').map(Number);
  const result = new Date(date);
  result.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  result.setHours(hours, minutes, 0, 0);
  return result;
}

/**
 * Generate available demo slots for a single coach.
 * Reads from coach_availability (the real weekly schedule set via Coaches page).
 * Skips is_class=true entries — those are teaching slots, not demo slots.
 *
 * @returns {{ generated: number, skipped: number }}
 */
export async function generateSlotsForCoach(
  coachId: string,
  academyId: string
): Promise<{ generated: number; skipped: number }> {
  const today = new Date();
  const endDate = addDays(today, GENERATE_DAYS_AHEAD);

  // ── Step 1: Fetch weekly schedule from real coach_availability table ──
  const { data: availability, error: availErr } = await supabase
    .from('coach_availability')
    .select('start_time, end_time, is_class, is_available, day_of_week')
    .eq('coach_id', coachId)
    .eq('academy_id', academyId)
    .eq('is_available', true);

  if (availErr) {
    console.error(`[SlotGen] Availability fetch error for coach ${coachId}:`, availErr.message);
    return { generated: 0, skipped: 0 };
  }

  // Filter to demo-compatible slots only (not class sessions)
  const demoSlots: (AvailabilitySlot & { day_of_week: number })[] = (availability || []).filter(
    (s: any) => !s.is_class
  );

  if (demoSlots.length === 0) {
    console.log(`[SlotGen] No demo-available slots for coach ${coachId} — skipping`);
    return { generated: 0, skipped: 0 };
  }

  // ── Step 2: Fetch overrides in the generation window ──────────────────
  const todayStr = format(today, 'yyyy-MM-dd');
  const endDateStr = format(endDate, 'yyyy-MM-dd');

  const { data: overrides } = await supabase
    .from('coach_availability_overrides')
    .select('override_date, override_type, slot_start, slot_end')
    .eq('coach_id', coachId)
    .eq('academy_id', academyId)
    .gte('override_date', todayStr)
    .lte('override_date', endDateStr)
    .eq('override_type', 'blocked');

  // Build a fast lookup: dateStr → { allDay: bool }
  const blockedDates = new Map<string, { allDay: boolean }>();
  (overrides as OverrideEntry[] || []).forEach(o => {
    if (!blockedDates.has(o.override_date)) {
      blockedDates.set(o.override_date, { allDay: false });
    }
    // Null slot_start = entire day is blocked
    if (!o.slot_start) {
      blockedDates.get(o.override_date)!.allDay = true;
    }
  });

  // ── Step 3: Fetch currently booked slots to avoid overwriting them ────
  const { data: bookedSlots } = await supabase
    .from('coach_available_slots')
    .select('slot_start')
    .eq('coach_id', coachId)
    .eq('slot_status', 'booked');

  const bookedStartTimes = new Set<string>(
    (bookedSlots || []).map((s: any) => s.slot_start)
  );

  // ── Step 4: Walk 14 days and build slots to upsert ───────────────────
  const slotsToUpsert: SlotToInsert[] = [];
  let skipped = 0;
  let cursor = new Date(today);

  while (isBefore(cursor, endDate)) {
    const dateStr = format(cursor, 'yyyy-MM-dd');
    const dayOfWeek = getDay(cursor); // 0=Sun … 6=Sat

    const blockInfo = blockedDates.get(dateStr);
    if (blockInfo?.allDay) {
      cursor = addDays(cursor, 1);
      continue;
    }

    const dayTemplates = demoSlots.filter(s => s.day_of_week === dayOfWeek);

    for (const template of dayTemplates) {
      // Apply template time to the current calendar date (local/IST)
      const localStart = applyTimeToDate(cursor, template.start_time);
      const localEnd   = applyTimeToDate(cursor, template.end_time);

      // Convert from IST to UTC using date-fns-tz (handles DST correctly)
      const utcStart = fromZonedTime(localStart, COACH_TIMEZONE);
      const utcEnd   = fromZonedTime(localEnd,   COACH_TIMEZONE);

      // Skip slots that have already passed
      if (isBefore(utcStart, new Date())) {
        skipped++;
        continue;
      }

      const utcStartISO = utcStart.toISOString();

      // Skip booked slots — they must never be overwritten
      if (bookedStartTimes.has(utcStartISO)) {
        skipped++;
        continue;
      }

      slotsToUpsert.push({
        academy_id:  academyId,
        coach_id:    coachId,
        slot_date:   dateStr,
        slot_start:  utcStartISO,
        slot_end:    utcEnd.toISOString(),
        slot_status: 'available',
        version:     1,
      });
    }

    cursor = addDays(cursor, 1);
  }

  // ── Step 5: Upsert — unique constraint on (coach_id, slot_start) ──────
  if (slotsToUpsert.length > 0) {
    const { error: upsertError } = await supabase
      .from('coach_available_slots')
      .upsert(slotsToUpsert, {
        onConflict: 'coach_id,slot_start',
        ignoreDuplicates: false,  // Update slot_end/version if slot was regenerated
      });

    if (upsertError) {
      console.error(`[SlotGen] Upsert error for coach ${coachId}:`, upsertError.message);
    }
  }

  // ── Step 6: Expire stale available slots from the past ───────────────
  await supabase
    .from('coach_available_slots')
    .update({ slot_status: 'expired' })
    .eq('coach_id', coachId)
    .eq('slot_status', 'available')
    .lt('slot_start', new Date().toISOString());

  console.log(
    `[SlotGen] Coach ${coachId}: ${slotsToUpsert.length} generated, ${skipped} skipped`
  );
  return { generated: slotsToUpsert.length, skipped };
}

/**
 * Generate slots for ALL coaches across ALL academies.
 * Called by the nightly cron job at 18:30 UTC (midnight IST).
 * Adds a 100ms delay between coaches to avoid DB connection saturation.
 */
export async function generateAllCoachSlots(): Promise<{
  totalGenerated: number;
  coachCount: number;
}> {
  console.log('[SlotGen] Starting full slot generation run...');

  const { data: coaches, error } = await supabase
    .from('users')
    .select('id, academy_id')
    .eq('role', 'coach');

  if (error) {
    console.error('[SlotGen] Failed to fetch coaches:', error.message);
    return { totalGenerated: 0, coachCount: 0 };
  }

  let totalGenerated = 0;

  for (const coach of coaches || []) {
    const result = await generateSlotsForCoach(coach.id, coach.academy_id);
    totalGenerated += result.generated;
    // Throttle: 100ms between coaches prevents burst DB pressure
    await new Promise(r => setTimeout(r, 100));
  }

  const count = coaches?.length || 0;
  console.log(`[SlotGen] Complete. ${totalGenerated} slots across ${count} coaches.`);
  return { totalGenerated, coachCount: count };
}
