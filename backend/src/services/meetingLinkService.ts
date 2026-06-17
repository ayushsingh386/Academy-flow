// ══════════════════════════════════════════════════════════════════════
// backend/src/services/meetingLinkService.ts
//
// PURPOSE: Generate video meeting links for demo sessions.
//
// PLATFORM SUPPORT:
//   - Google Meet (via Calendar API) — requires GOOGLE_CLIENT_ID +
//     GOOGLE_CLIENT_SECRET + GOOGLE_REFRESH_TOKEN env vars
//   - Jitsi Meet  — free, no credentials, deterministic room name
//   - physical / phone — returns null link
//
// DESIGN: Never throws. Always returns a MeetingInfo object.
//   Google Meet → Jitsi fallback is automatic.
//   Called non-blocking after demo session is persisted to DB.
// ══════════════════════════════════════════════════════════════════════

export interface MeetingInfo {
  meeting_link:      string | null;
  meeting_id:        string | null;
  meeting_platform:  string;
  meeting_password:  string | null;
  calendar_event_id: string | null;
}

export interface DemoSessionInput {
  id:                    string;
  scheduled_at:          string;
  duration_minutes?:     number;
  meeting_platform?:     string;
  student_name?:         string;
  student_current_level?: string;
  student_goals?:        string;
  preferred_language?:   string;
  special_notes?:        string;
  parent_email?:         string;
}

// ── Jitsi Meet ────────────────────────────────────────────────────────
// Room name is deterministic: same demoId → same room.
// No account needed. Works out of the box.
function generateJitsiLink(demoId: string): MeetingInfo {
  const room = `academyflow-${demoId.replace(/-/g, '').substring(0, 12)}`;
  return {
    meeting_link:      `https://meet.jit.si/${room}`,
    meeting_id:        room,
    meeting_platform:  'jitsi',
    meeting_password:  null,
    calendar_event_id: null,
  };
}

// ── Google Meet ───────────────────────────────────────────────────────
// Lazy-loaded: googleapis is not imported unless credentials exist.
// Falls back to Jitsi silently if the package is missing or the API fails.
let _googleCalendar: any = null;

function getGoogleCalendarClient(): any | null {
  if (_googleCalendar) return _googleCalendar;

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) return null;

  try {
     
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { google } = require('googleapis');
    const auth = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET);
    auth.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });
    _googleCalendar = google.calendar({ version: 'v3', auth });
    return _googleCalendar;
  } catch {
    console.warn('[MeetingLink] googleapis not available — using Jitsi');
    return null;
  }
}

async function generateGoogleMeetLink(demo: DemoSessionInput): Promise<MeetingInfo> {
  const calendar = getGoogleCalendarClient();
  if (!calendar) return generateJitsiLink(demo.id);

  try {
    const startMs  = new Date(demo.scheduled_at).getTime();
    const endMs    = startMs + (demo.duration_minutes ?? 30) * 60_000;
    const endTime  = new Date(endMs).toISOString();

    const event = {
      summary: `Chess Demo — ${demo.student_name ?? 'Student'}`,
      description: [
        `Level: ${demo.student_current_level ?? 'Unknown'}`,
        `Goals: ${demo.student_goals        ?? 'Not specified'}`,
        `Language: ${demo.preferred_language ?? 'English'}`,
        demo.special_notes ? `Notes: ${demo.special_notes}` : '',
      ].filter(Boolean).join('\n'),
      start: { dateTime: demo.scheduled_at, timeZone: 'Asia/Kolkata' },
      end:   { dateTime: endTime,           timeZone: 'Asia/Kolkata' },
      conferenceData: {
        createRequest: {
          requestId: demo.id, // idempotent — same demo always gets same event
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
      attendees: demo.parent_email ? [{ email: demo.parent_email }] : [],
    };

    const response = await calendar.events.insert({
      calendarId:            'primary',
      resource:              event,
      conferenceDataVersion: 1,
      sendUpdates:           'none', // We handle notifications via WhatsApp
    });

    return {
      meeting_link:      response.data.hangoutLink  ?? null,
      meeting_id:        response.data.id           ?? null,
      meeting_platform:  'google_meet',
      meeting_password:  null,
      calendar_event_id: response.data.id           ?? null,
    };
  } catch (err: any) {
    console.error('[MeetingLink] Google Meet failed — falling back to Jitsi:', err.message);
    return generateJitsiLink(demo.id);
  }
}

// ── Main Export ───────────────────────────────────────────────────────
/**
 * Generate a meeting link for a demo session.
 * Dispatches to the correct provider based on `demo.meeting_platform`.
 * Never throws — always returns a MeetingInfo object.
 */
export async function generateMeetingLink(demo: DemoSessionInput): Promise<MeetingInfo> {
  const platform = demo.meeting_platform ?? 'google_meet';

  switch (platform) {
    case 'google_meet': return generateGoogleMeetLink(demo);
    case 'jitsi':       return generateJitsiLink(demo.id);
    case 'physical':
    case 'phone':
      return { meeting_link: null, meeting_id: null, meeting_platform: platform, meeting_password: null, calendar_event_id: null };
    default:
      return generateJitsiLink(demo.id);
  }
}
