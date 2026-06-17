import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { requireFeature } from '../middleware/subscription';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

const LICHESS_BASE = 'https://lichess.org/api';

router.get('/user/:username', requireAuth, requireFeature('lichess'), async (req: AuthRequest, res) => {
  const { username } = req.params;
  const { student_id } = req.query;
  const { academyId } = req;

  try {
    const profileRes = await fetch(`${LICHESS_BASE}/user/${username}`, {
      headers: { 'Accept': 'application/json' }
    });
    if (!profileRes.ok) throw new Error(`Lichess API error: ${profileRes.status}`);
    const profile = await profileRes.json() as any;
    
    // Fetch recent games (last 10)
    const gamesRes = await fetch(`${LICHESS_BASE}/games/user/${username}?max=10&opening=true`, {
      headers: { 'Accept': 'application/x-ndjson' }
    });
    
    let games: any[] = [];
    if (gamesRes.ok) {
      const ndjson = await gamesRes.text();
      games = ndjson.split('\n')
        .filter(line => line.trim())
        .map(line => {
          try {
            const g = JSON.parse(line);
            return {
              id: g.id,
              speed: g.speed,
              opening: g.opening?.name || null,
              result: g.winner || 'draw',
              white: g.players?.white?.user?.name || g.players?.white?.user?.id || 'Anonymous',
              black: g.players?.black?.user?.name || g.players?.black?.user?.id || 'Anonymous',
              whiteRating: g.players?.white?.rating || 0,
              blackRating: g.players?.black?.rating || 0,
              url: `https://lichess.org/${g.id}`,
              playedAt: g.createdAt
            };
          } catch (e) {
            return null;
          }
        })
        .filter(g => g !== null);
    }

    const ratings = {
      blitz: profile.perfs?.blitz?.rating || null,
      rapid: profile.perfs?.rapid?.rating || null,
      classical: profile.perfs?.classical?.rating || null,
      puzzle: profile.perfs?.puzzle?.rating || null,
    };

    if (student_id && academyId) {
      await req.supabase!
        .from('students')
        .update({
          lichess_rating_blitz: ratings.blitz,
          lichess_rating_rapid: ratings.rapid,
          lichess_rating_classical: ratings.classical,
          lichess_rating_puzzle: ratings.puzzle,
          lichess_last_synced_at: new Date().toISOString(),
        })
        .match({ id: student_id as string, academy_id: academyId });
    }

    sendSuccess(res, { 
      username: profile.username, 
      ratings,
      online: profile.online || false,
      profileUrl: `https://lichess.org/@/${profile.username}`,
      games 
    });
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

router.post('/sync-all', requireAuth, async (req: AuthRequest, res) => {
  const { academyId } = req;
  try {
    const { data: students } = await req.supabase!
      .from('students')
      .select('id, lichess_username')
      .eq('academy_id', academyId)
      .not('lichess_username', 'is', null);

    if (!students?.length) return sendSuccess(res, { synced: 0 });

    let synced = 0;
    for (const student of students) {
      try {
        const profileRes = await fetch(`${LICHESS_BASE}/user/${student.lichess_username}`);
        if (!profileRes.ok) continue;
        const profile = await profileRes.json() as any;

        await req.supabase!.from('students').update({
          lichess_rating_blitz: profile.perfs?.blitz?.rating || null,
          lichess_rating_rapid: profile.perfs?.rapid?.rating || null,
          lichess_rating_classical: profile.perfs?.classical?.rating || null,
          lichess_rating_puzzle: profile.perfs?.puzzle?.rating || null,
          lichess_last_synced_at: new Date().toISOString(),
        }).match({ id: student.id, academy_id: academyId });
        synced++;
        await new Promise(r => setTimeout(r, 1100));
      } catch {
        // Ignore errors for individual student sync
      }
    }
    sendSuccess(res, { synced });
  } catch (err: any) {
    sendError(res, err.message, 500);
  }
});

export default router;

