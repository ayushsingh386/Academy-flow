 
import React, { useState } from 'react';
import { ExternalLink, RefreshCw, Swords, Trophy, Target, Zap, Loader2, BookOpen, Clock } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface LichessRatings {
  blitz: number | null;
  rapid: number | null;
  classical: number | null;
  puzzle: number | null;
  bullet: number | null;
}

interface LichessGame {
  id: string;
  speed: string;
  opening: string | null;
  result: string;
  white: string;
  black: string;
  whiteRating: number;
  blackRating: number;
  url: string;
  playedAt: number;
}

interface LichessData {
  username: string;
  title: string | null;
  online: boolean;
  ratings: LichessRatings;
  games: LichessGame[];
  profileUrl: string;
}

interface Props {
  studentId: string;
  lichessUsername?: string | null;
  cachedRatings?: {
    blitz?: number;
    rapid?: number;
    classical?: number;
    puzzle?: number;
  };
}

const RATING_TYPES: { key: keyof LichessRatings; label: string; icon: React.FC<any>; color: string }[] = [
  { key: 'blitz', label: 'Blitz', icon: Zap, color: 'from-amber-500 to-orange-500' },
  { key: 'rapid', label: 'Rapid', icon: Clock, color: 'from-blue-500 to-indigo-500' },
  { key: 'classical', label: 'Classical', icon: BookOpen, color: 'from-emerald-500 to-teal-500' },
  { key: 'puzzle', label: 'Puzzles', icon: Target, color: 'from-purple-500 to-fuchsia-500' },
];

const SpeedIcon: Record<string, string> = {
  bullet: '⚡',
  blitz: '🔥',
  rapid: '⏱️',
  classical: '♟️',
  correspondence: '✉️',
};

const StudentLichessPanel: React.FC<Props> = ({ studentId, lichessUsername, cachedRatings }) => {
  const [data, setData] = useState<LichessData | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const fetchLichess = async () => {
    if (!lichessUsername) return;
    setLoading(true);
    
    try {
      const result = await fetchWithAuth(`/lichess/user/${lichessUsername}?student_id=${studentId}`);
      setData(result);
    } catch (e: any) {
      toast(e.message || 'Failed to fetch Lichess data', 'error');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (lichessUsername) {
      fetchLichess();
    }
  }, [lichessUsername]);

  if (!lichessUsername) {
    return (
      <div className="p-8 bg-slate-50 rounded-[2rem] border border-dashed border-slate-200 text-center flex flex-col items-center justify-center min-h-[300px]">
        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-slate-200 mb-4 shadow-sm border border-slate-100"><Swords size={32} /></div>
        <h4 className="text-sm font-bold text-slate-800">Lichess ID Required</h4>
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 max-w-[200px]">Add a Lichess username in the overview section to track progress</p>
      </div>
    );
  }

  // Show cached ratings if not yet fetched live
  const ratings = data?.ratings || cachedRatings;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg flex items-center justify-center">
            <Trophy size={13} className="text-white" />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Lichess Profile</p>
            <a
              href={data?.profileUrl || `https://lichess.org/@/${lichessUsername}`}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-bold text-blue-600 hover:underline flex items-center gap-1"
            >
              @{data?.username || lichessUsername}
              {data?.title && <span className="bg-amber-100 text-amber-700 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">{data.title}</span>}
              <ExternalLink size={11} />
            </a>
          </div>
        </div>
        <button
          onClick={fetchLichess}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all disabled:opacity-60"
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          {loading ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      

      {/* Rating Cards */}
      {ratings && (
        <div className="grid grid-cols-2 gap-2">
          {RATING_TYPES.map(({ key, label, icon: Icon, color }) => {
            const val = (ratings as any)[key];
            return (
              <div key={key} className="relative overflow-hidden bg-white rounded-2xl border border-gray-100 p-3 shadow-sm">
                <div className={`absolute -top-4 -right-4 w-14 h-14 rounded-full bg-gradient-to-br ${color} opacity-10`} />
                <div className="flex items-center gap-1.5 mb-1">
                  <Icon size={12} className="text-gray-400" />
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
                </div>
                <p className={`text-2xl font-bold ${val ? 'text-gray-900' : 'text-gray-300'}`}>
                  {val ?? '—'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {!ratings && !loading && (
        <div className="text-center py-4 text-sm text-gray-400">
          Click <strong>Sync Now</strong> to load live ratings
        </div>
      )}

      {/* Recent Games */}
      {data?.games && data.games.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Recent Games</h4>
          <div className="space-y-1.5">
            {data.games.slice(0, 8).map(game => {
              const isWhite = game.white?.toLowerCase() === lichessUsername.toLowerCase();
              const opponentName = isWhite ? game.black : game.white;
              const opponentRating = isWhite ? game.blackRating : game.whiteRating;
              const won = (game.result === 'white' && isWhite) || (game.result === 'black' && !isWhite);
              const draw = game.result === 'draw' || game.result === null || !game.result;
              const resultColor = draw ? 'bg-gray-100 text-gray-500' : won ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700';
              const resultLabel = draw ? '½' : won ? 'W' : 'L';

              return (
                <a
                  key={game.id}
                  href={game.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 p-2 bg-white hover:bg-gray-50 rounded-xl border border-gray-100 transition-all group"
                >
                  <span className={`w-6 h-6 rounded-lg text-[10px] font-bold flex items-center justify-center shrink-0 ${resultColor}`}>
                    {resultLabel}
                  </span>
                  <span className="text-sm mr-0.5">{SpeedIcon[game.speed] || '♙'}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-gray-700 truncate">
                      vs {opponentName} ({opponentRating})
                    </p>
                    {game.opening && (
                      <p className="text-[10px] text-gray-400 truncate">{game.opening}</p>
                    )}
                  </div>
                  <ExternalLink size={11} className="text-gray-300 group-hover:text-blue-500 shrink-0 transition-colors" />
                </a>
              );
            })}
          </div>
        </div>
      )}

      {data && (
        <div className="flex items-center justify-between text-[10px] text-gray-400">
          <span className="flex items-center gap-1">
            <div className={`w-1.5 h-1.5 rounded-full ${data.online ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'}`} />
            {data.online ? 'Online on Lichess' : 'Offline'}
          </span>
          <span>Synced just now</span>
        </div>
      )}
    </div>
  );
};

export default StudentLichessPanel;
