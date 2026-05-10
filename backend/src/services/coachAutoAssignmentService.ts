// ══════════════════════════════════════════════════════════════════════
// backend/src/services/coachAutoAssignmentService.ts
//
// PURPOSE:
//   Rank available coaches for a requested demo slot using a weighted
//   multi-factor scoring algorithm.
//
// SCORING BREAKDOWN (100 points max):
//   30pts — Slot Availability     (precondition to appear in results)
//   25pts — Expertise Match       (student level vs coach specialization)
//   20pts — Language Match        (parent's preferred language)
//   15pts — Workload Balance      (current student load vs capacity)
//   10pts — Historical Conversion (demo-to-enrollment rate — tiebreaker)
//
// WHY expertise > conversion:
//   Assigning a 70%-converting coach to a beginner when they specialize in
//   advanced students will produce a BELOW-average demo for that student.
//   Match quality determines outcome quality — conversion rate is a tiebreaker.
// ══════════════════════════════════════════════════════════════════════

import { supabase } from '../config/supabase';

// ── Types ──────────────────────────────────────────────────────────────

interface CoachRecord {
  id: string;
  name?: string;
  full_name?: string;
  expertise_level?: string;
  languages?: string[];
  max_demos_per_day?: number;
  max_students?: number;
  current_student_count?: number;
  demo_conversion_rate?: number;
  avg_demo_rating?: number;
  is_available_for_demos?: boolean;
}

interface DemoRequirements {
  student_level?: string;
  preferred_language?: string;
}

interface ScoredCoach {
  coach_id: string;
  coach_name: string;
  score: number;
  match_percentage: number;
  reasons: string[];
  warnings: string[];
  slot_id: string;
  slot_start: string;
  slot_end: string;
  slot_version: number;
  meta: {
    expertise_level?: string;
    languages?: string[];
    workload: string;
    demos_today: number;
    conversion_rate: string;
    avg_rating?: number;
  };
}

interface AssignmentResult {
  coaches: ScoredCoach[];
  top_recommendation: ScoredCoach | null;
  total_available: number;
}

interface SlotCalendarEntry {
  slot_id: string;
  slot_start: string;
  slot_end: string;
  version: number;
  coach: {
    id?: string;
    name?: string;
    expertise?: string;
    rating?: number;
  };
}

// Weights — must sum to 100
const W = {
  AVAILABILITY: 30,
  EXPERTISE:    25,
  LANGUAGE:     20,
  WORKLOAD:     15,
  CONVERSION:   10,
} as const;

// Expertise match matrix: [studentLevel][coachExpertise] → 0.0–1.0 multiplier
const EXPERTISE_MATRIX: Record<string, Record<string, number>> = {
  complete_beginner: {
    beginner_specialist: 1.0,
    all_levels:          0.9,
    intermediate:        0.5,
    advanced:            0.3,
  },
  beginner: {
    beginner_specialist: 1.0,
    all_levels:          0.9,
    intermediate:        0.6,
    advanced:            0.4,
  },
  intermediate: {
    intermediate:        1.0,
    all_levels:          0.9,
    advanced:            0.7,
    beginner_specialist: 0.3,
  },
  advanced: {
    advanced:            1.0,
    all_levels:          0.9,
    intermediate:        0.5,
    beginner_specialist: 0.2,
  },
};

// ── Core Scoring Function ──────────────────────────────────────────────

/**
 * Compute match score for one coach against student/lead requirements.
 * Caller guarantees the coach has an available slot (availability is a precondition).
 */
export function scoreCoach(
  coach: CoachRecord,
  requirements: DemoRequirements,
  demosToday: number = 0
): Omit<ScoredCoach, 'slot_id' | 'slot_start' | 'slot_end' | 'slot_version'> {
  let score = 0;
  const reasons: string[] = [];
  const warnings: string[] = [];

  // ── 1. AVAILABILITY (30pts) — always full: caller filtered by available slot ──
  score += W.AVAILABILITY;
  reasons.push('Available at requested time');

  // ── 2. EXPERTISE MATCH (25pts) ──────────────────────────────────────
  const studentLevel = requirements.student_level || 'beginner';
  const expertise    = coach.expertise_level || 'all_levels';
  const multiplier   = EXPERTISE_MATRIX[studentLevel]?.[expertise] ?? 0.5;
  const expertisePoints = Math.round(W.EXPERTISE * multiplier);
  score += expertisePoints;

  if (multiplier >= 0.9) {
    reasons.push(`Strong expertise match for ${studentLevel} students`);
  } else if (multiplier >= 0.6) {
    reasons.push(`Adequate expertise for ${studentLevel} level`);
  } else {
    warnings.push(
      `Coach specialises in ${expertise} — may not be ideal for a ${studentLevel} student`
    );
  }

  // ── 3. LANGUAGE MATCH (20pts) ────────────────────────────────────────
  const preferred     = requirements.preferred_language || 'English';
  const coachLangs    = coach.languages || ['English'];

  if (coachLangs.includes(preferred)) {
    score += W.LANGUAGE;
    reasons.push(`Fluent in ${preferred}`);
  } else if (coachLangs.includes('English')) {
    score += Math.round(W.LANGUAGE * 0.4);
    warnings.push(`Does not speak ${preferred} — demo will be in English`);
  } else {
    warnings.push('No common language confirmed between coach and parent');
  }

  // ── 4. WORKLOAD BALANCE (15pts) ──────────────────────────────────────
  const current      = coach.current_student_count ?? 0;
  const max          = coach.max_students ?? 30;
  const ratio        = current / max;
  let workloadPoints = 0;

  if (ratio < 0.5) {
    workloadPoints = W.WORKLOAD;
    reasons.push('Low workload — high bandwidth for a new student');
  } else if (ratio < 0.75) {
    workloadPoints = Math.round(W.WORKLOAD * 0.6);
    reasons.push('Moderate workload');
  } else if (ratio < 0.90) {
    workloadPoints = Math.round(W.WORKLOAD * 0.3);
    warnings.push(`${Math.round(ratio * 100)}% capacity — limited bandwidth`);
  } else {
    workloadPoints = 0;
    warnings.push('Near full capacity');
  }
  score += workloadPoints;

  // Daily demo limit check
  const maxDemos = coach.max_demos_per_day ?? 4;
  if (demosToday >= maxDemos) {
    score -= 25;
    warnings.push(`At daily demo limit (${demosToday}/${maxDemos})`);
  } else if (demosToday === maxDemos - 1) {
    score -= 8;
    warnings.push('This would be the last demo slot for today');
  }

  // ── 5. CONVERSION RATE (10pts) — tiebreaker only ────────────────────
  const rate = coach.demo_conversion_rate ?? 0;

  if (rate >= 70) {
    score += W.CONVERSION;
    reasons.push(`High conversion rate (${rate.toFixed(0)}%)`);
  } else if (rate >= 50) {
    score += Math.round(W.CONVERSION * 0.6);
    reasons.push(`Good conversion rate (${rate.toFixed(0)}%)`);
  } else if (rate >= 30) {
    score += Math.round(W.CONVERSION * 0.3);
  } else if (rate === 0) {
    score += Math.round(W.CONVERSION * 0.5); // New coach — no penalty
    reasons.push('New coach — no demo history yet');
  }

  return {
    coach_id:        coach.id,
    coach_name:      coach.name || coach.full_name || 'Coach',
    score:           Math.max(0, Math.round(score)),
    match_percentage: Math.max(0, Math.min(100, Math.round(score))),
    reasons,
    warnings,
    meta: {
      expertise_level: coach.expertise_level,
      languages:       coach.languages,
      workload:        `${current}/${max}`,
      demos_today:     demosToday,
      conversion_rate: `${rate}%`,
      avg_rating:      coach.avg_demo_rating,
    },
  };
}

// ── Public API ─────────────────────────────────────────────────────────

/**
 * Find and rank all available coaches for a slot time + student requirements.
 * Uses a ±15 min window around the requested time to handle slight mismatches.
 */
export async function findBestCoaches(
  academyId: string,
  requestedSlotStart: string,
  requirements: DemoRequirements = {}
): Promise<AssignmentResult> {
  const slotTime = new Date(requestedSlotStart);
  const dateStr  = slotTime.toISOString().split('T')[0];

  // ±15 minute window
  const windowStart = new Date(slotTime.getTime() - 15 * 60_000).toISOString();
  const windowEnd   = new Date(slotTime.getTime() + 15 * 60_000).toISOString();

  // Fetch available slots with coach data in one join query
  const { data: slots, error } = await supabase
    .from('coach_available_slots')
    .select(`
      id, slot_start, slot_end, coach_id, version,
      coach:users!inner(
        id, name, full_name, expertise_level, languages,
        max_demos_per_day, max_students, current_student_count,
        demo_conversion_rate, avg_demo_rating, is_available_for_demos
      )
    `)
    .eq('academy_id', academyId)
    .eq('slot_status', 'available')
    .gte('slot_start', windowStart)
    .lte('slot_start', windowEnd);

  if (error) {
    console.error('[AutoAssign] Slot fetch error:', error.message);
    return { coaches: [], top_recommendation: null, total_available: 0 };
  }

  if (!slots || slots.length === 0) {
    return { coaches: [], top_recommendation: null, total_available: 0 };
  }

  // Fetch today's demo counts per coach (for daily-limit check)
  const coachIds = [...new Set(slots.map((s: any) => s.coach_id))] as string[];

  const { data: todayDemos } = await supabase
    .from('demo_sessions')
    .select('coach_id')
    .eq('academy_id', academyId)
    .in('coach_id', coachIds)
    .gte('scheduled_at', `${dateStr}T00:00:00.000Z`)
    .lte('scheduled_at', `${dateStr}T23:59:59.999Z`)
    .neq('status', 'cancelled');

  const demosPerCoach: Record<string, number> = {};
  (todayDemos || []).forEach((d: any) => {
    demosPerCoach[d.coach_id] = (demosPerCoach[d.coach_id] || 0) + 1;
  });

  // Score each coach and sort descending
  const scoredCoaches: ScoredCoach[] = (slots as any[])
    .filter(slot => slot.coach?.is_available_for_demos !== false)
    .map(slot => ({
      ...scoreCoach(slot.coach, requirements, demosPerCoach[slot.coach_id] || 0),
      slot_id:      slot.id,
      slot_start:   slot.slot_start,
      slot_end:     slot.slot_end,
      slot_version: slot.version,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    coaches:          scoredCoaches,
    top_recommendation: scoredCoaches[0] || null,
    total_available:  scoredCoaches.length,
  };
}

/**
 * Get all available slots grouped by date for the scheduling calendar UI.
 */
export async function getSlotCalendar(
  academyId: string,
  startDate: string,
  endDate: string
): Promise<Record<string, SlotCalendarEntry[]>> {
  const { data: slots, error } = await supabase
    .from('coach_available_slots')
    .select(`
      id, slot_date, slot_start, slot_end, coach_id, version,
      coach:users!inner(id, name, full_name, expertise_level, avg_demo_rating)
    `)
    .eq('academy_id', academyId)
    .eq('slot_status', 'available')
    .gte('slot_date', startDate)
    .lte('slot_date', endDate)
    .order('slot_start', { ascending: true });

  if (error) {
    console.error('[AutoAssign] Calendar fetch error:', error.message);
    return {};
  }

  return (slots || []).reduce((acc: Record<string, SlotCalendarEntry[]>, slot: any) => {
    if (!acc[slot.slot_date]) acc[slot.slot_date] = [];
    acc[slot.slot_date].push({
      slot_id:    slot.id,
      slot_start: slot.slot_start,
      slot_end:   slot.slot_end,
      version:    slot.version,
      coach: {
        id:        slot.coach?.id,
        name:      slot.coach?.name || slot.coach?.full_name,
        expertise: slot.coach?.expertise_level,
        rating:    slot.coach?.avg_demo_rating,
      },
    });
    return acc;
  }, {});
}
