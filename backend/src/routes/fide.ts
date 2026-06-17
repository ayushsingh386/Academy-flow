import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

const FIDE_API_BASE = 'https://fide-api.vercel.app';

interface FidePlayer {
  fide_id: string;
  name: string;
  fide_title?: string;
  classical_rating?: number;
  rapid_rating?: number;
  blitz_rating?: number;
  federation?: string;
}

router.get('/player/:fideId', requireAuth, async (req: AuthRequest, res) => {
  const fideId = req.params.fideId as string;
  if (!/^\d{1,8}$/.test(fideId)) {
    return sendError(res, 'Invalid FIDE ID format. Must be 1–8 digits.', 400);
  }

  try {
    const apiRes = await fetch(`${FIDE_API_BASE}/player_info/?fide_id=${fideId}`, {
      headers: { 'Accept': 'application/json' }
    });
    if (!apiRes.ok) throw new Error(`FIDE API error: ${apiRes.status}`);
    const player = await apiRes.json() as FidePlayer;
    sendSuccess(res, player);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

router.post('/sync/:studentId', requireAuth, async (req: AuthRequest, res) => {
  const { studentId } = req.params;
  const { academyId } = req;

  try {
    const { data: student } = await req.supabase!
      .from('students')
      .select('id, fide_id, name')
      .match({ id: studentId, academy_id: academyId })
      .single();

    if (!student?.fide_id) return sendError(res, 'Student or FIDE ID not found', 404);

    const apiRes = await fetch(`${FIDE_API_BASE}/player_info/?fide_id=${student.fide_id}`);
    if (!apiRes.ok) throw new Error('FIDE API error');
    const player = await apiRes.json() as FidePlayer;

    const { data: updated } = await req.supabase!
      .from('students')
      .update({
        fide_rating: player.classical_rating || null,
        fide_title: player.fide_title || null,
        fide_rating_synced_at: new Date().toISOString(),
      })
      .match({ id: studentId, academy_id: academyId })
      .select()
      .single();

    sendSuccess(res, updated);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

router.post('/sync-all', requireAuth, async (req: AuthRequest, res) => {
  const { academyId } = req;
  try {
    const { data: students } = await req.supabase!
      .from('students')
      .select('id, fide_id, name')
      .eq('academy_id', academyId)
      .not('fide_id', 'is', null);

    if (!students?.length) return sendSuccess(res, { synced: 0 });

    let synced = 0;
    for (const student of students) {
      try {
        const apiRes = await fetch(`${FIDE_API_BASE}/player_info/?fide_id=${student.fide_id}`);
        if (!apiRes.ok) continue;
        const player = await apiRes.json() as FidePlayer;

        await req.supabase!.from('students').update({
          fide_rating: player.classical_rating || null,
          fide_title: player.fide_title || null,
          fide_rating_synced_at: new Date().toISOString(),
        }).match({ id: student.id, academy_id: academyId });
        synced++;
        await new Promise(r => setTimeout(r, 500));
      } catch {
        // Ignore errors for individual student sync
      }
    }
    sendSuccess(res, { synced });
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

router.get('/history/:fideId', requireAuth, async (req: AuthRequest, res) => {
  const fideId = req.params.fideId as string;
  try {
    const apiRes = await fetch(`${FIDE_API_BASE}/player_history/?fide_id=${fideId}`);
    const history = await apiRes.json();
    sendSuccess(res, history);
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

