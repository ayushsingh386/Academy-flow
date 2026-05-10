
import React, { useState, useEffect } from 'react';
import { 
  Zap, Target, RefreshCw, 
  BrainCircuit, Layout, History, ChevronRight, 
  Clock, Swords, TrendingUp,
  Brain, Star
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

interface WeaknessProfile {
  opening_weakness_score: number;
  tactics_weakness_score: number;
  endgame_weakness_score: number;
  time_pressure_weakness_score: number;
  weak_openings_as_white: string[];
  weak_openings_as_black: string[];
  primary_recommendation: string;
  games_analyzed: number;
  last_analyzed_at: string;
}

interface GameAnalysis {
  id: string;
  lichess_game_id: string;
  played_at: string;
  result: 'win' | 'loss' | 'draw';
  opening_name: string;
  phase_lost: 'opening' | 'middlegame' | 'endgame' | null;
  has_time_pressure: boolean;
  student_rating_after: number;
  opponent_rating: number;
}

interface PuzzleAssignment {
  id: string;
  puzzle_id: string;
  theme: string;
  rating: number;
  status: 'pending' | 'completed';
  assigned_at: string;
}

interface Props {
  studentId: string;
  studentName: string;
  lichessUsername?: string | null;
}

const ChessIntelligencePanel: React.FC<Props> = ({ studentId, studentName, lichessUsername }) => {
  const [profile, setProfile] = useState<WeaknessProfile | null>(null);
  const [analyses, setAnalyses] = useState<GameAnalysis[]>([]);
  const [puzzles, setPuzzles] = useState<PuzzleAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const { toast } = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const [profileData, analysesData, puzzlesData] = await Promise.all([
        fetchWithAuth(`/chess-analytics/student/${studentId}/profile`),
        fetchWithAuth(`/chess-analytics/student/${studentId}/analyses?limit=5`),
        fetchWithAuth(`/chess-analytics/student/${studentId}/puzzles?status=pending`)
      ]);
      setProfile(profileData.id ? profileData : null);
      setAnalyses(analysesData || []);
      setPuzzles(puzzlesData || []);
    } catch (err: any) {
      toast(err.message || 'Failed to load intelligence data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [studentId]);

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      await fetchWithAuth(`/chess-analytics/student/${studentId}/analyze`, { method: 'POST' });
      toast('Analysis started in background. Refresh in a minute.', 'success');
      // Set a timeout to refresh data after a while
      setTimeout(loadData, 5000);
    } catch (err: any) {
      toast(err.message || 'Failed to start analysis', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const assignPuzzles = async () => {
    try {
      await fetchWithAuth(`/chess-analytics/student/${studentId}/puzzles/assign`, { method: 'POST' });
      toast('New puzzles assigned based on weaknesses!', 'success');
      loadData();
    } catch (err: any) {
      toast(err.message || 'Failed to assign puzzles', 'error');
    }
  };

  const getScoreColor = (score: number) => {
    if (score > 70) return 'text-rose-500 bg-rose-50 border-rose-100';
    if (score > 40) return 'text-amber-500 bg-amber-50 border-amber-100';
    return 'text-emerald-500 bg-emerald-50 border-emerald-100';
  };

  const getScoreLabel = (score: number) => {
    if (score > 70) return 'Critical';
    if (score > 40) return 'Needs Work';
    return 'Solid';
  };

  if (!lichessUsername) {
    return (
      <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-[32px] bg-slate-50/50">
        <Swords size={40} className="mx-auto text-slate-200 mb-4" />
        <h4 className="text-lg font-bold text-slate-800 mb-2">Lichess ID Required</h4>
        <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">
          To enable AI Analysis, please add {studentName}'s Lichess username in the Overview section first.
        </p>
      </div>
    );
  }

  if (loading && !profile) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-4 border-slate-100 border-t-fuchsia-500 rounded-full animate-spin" />
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Aggregating Chess Intelligence...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold text-slate-900 tracking-tight">AI Game Analytics</h3>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Deep analysis of last 30 games</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={runAnalysis}
            disabled={analyzing}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider hover:shadow-lg hover:shadow-fuchsia-500/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {analyzing ? <RefreshCw size={14} className="animate-spin" /> : <Brain size={14} />}
            {analyzing ? 'Analyzing...' : 'Deep Refresh'}
          </button>
        </div>
      </div>

      {!profile ? (
        <div className="p-12 text-center border-2 border-dashed border-slate-100 rounded-[32px] bg-slate-50/50">
          <BrainCircuit size={40} className="mx-auto text-slate-200 mb-4" />
          <h4 className="text-lg font-bold text-slate-800 mb-2">No Analysis Data Yet</h4>
          <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">
            Run a deep analysis to identify {studentName}'s strengths and weaknesses across different game phases.
          </p>
          <button
            onClick={runAnalysis}
            className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all active:scale-95"
          >
            Start Initial Analysis
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Stats */}
          <div className="lg:col-span-8 space-y-8">
            {/* Weakness Radar / Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Opening Phase', score: profile.opening_weakness_score, icon: Layout, color: 'blue' },
                { label: 'Tactical Precision', score: profile.tactics_weakness_score, icon: Zap, color: 'fuchsia' },
                { label: 'Endgame Technique', score: profile.endgame_weakness_score, icon: Target, color: 'emerald' },
                { label: 'Time Management', score: profile.time_pressure_weakness_score, icon: Clock, color: 'orange' },
              ].map(stat => (
                <div key={stat.label} className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-md transition-shadow group">
                  <div className="flex items-center justify-between mb-4">
                    <div className={cn("p-3 rounded-xl transition-colors", `bg-${stat.color}-50 text-${stat.color}-500`)}>
                      <stat.icon size={20} />
                    </div>
                    <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border", getScoreColor(stat.score))}>
                      {getScoreLabel(stat.score)}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 mb-1">{stat.label}</h4>
                  <div className="flex items-end justify-between">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold text-slate-900">{stat.score}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Weakness Index</span>
                    </div>
                    <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={cn("h-full rounded-full transition-all duration-1000", stat.score > 70 ? 'bg-rose-500' : stat.score > 40 ? 'bg-amber-500' : 'bg-emerald-500')}
                        style={{ width: `${stat.score}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* AI Recommendation */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-8 rounded-[2.5rem] text-white relative overflow-hidden group shadow-xl">
              <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
                <BrainCircuit size={120} />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-fuchsia-500 rounded-lg flex items-center justify-center">
                    <Star size={16} className="text-white fill-white" />
                  </div>
                  <span className="text-[10px] font-bold text-fuchsia-400 uppercase tracking-widest">Coach's Intelligence Insight</span>
                </div>
                <h4 className="text-xl font-bold mb-4 leading-tight">Mastery Recommendation</h4>
                <p className="text-slate-300 leading-relaxed font-medium mb-6">
                  "{profile.primary_recommendation}"
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.weak_openings_as_white.slice(0, 3).map(eco => (
                    <span key={eco} className="px-3 py-1 bg-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest">Review: {eco} (White)</span>
                  ))}
                  {profile.weak_openings_as_black.slice(0, 3).map(eco => (
                    <span key={eco} className="px-3 py-1 bg-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest">Review: {eco} (Black)</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Game Reports */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                <History size={16} className="text-slate-400" /> Recent Performance Reports
              </h4>
              <div className="grid grid-cols-1 gap-3">
                {analyses.map(analysis => (
                  <div key={analysis.id} className="flex items-center justify-between p-5 bg-white border border-slate-100 rounded-2xl hover:bg-slate-50 transition-all group">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs",
                        analysis.result === 'win' ? 'bg-emerald-500' : analysis.result === 'loss' ? 'bg-rose-500' : 'bg-slate-400'
                      )}>
                        {analysis.result.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 truncate max-w-[180px]">
                          {analysis.opening_name || 'Standard Game'}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                          {new Date(analysis.played_at).toLocaleDateString()} • {analysis.opponent_rating} Opponent
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right hidden sm:block">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Ending Rating</p>
                        <p className="text-sm font-bold text-slate-900">{analysis.student_rating_after}</p>
                      </div>
                      {analysis.phase_lost && (
                        <div className="text-right hidden sm:block">
                          <p className="text-[9px] font-bold text-rose-400 uppercase tracking-widest">Lost In</p>
                          <p className="text-sm font-bold text-rose-600 capitalize">{analysis.phase_lost}</p>
                        </div>
                      )}
                      <a 
                        href={`https://lichess.org/${analysis.lichess_game_id}`} 
                        target="_blank" 
                        rel="noreferrer"
                        className="p-2 bg-slate-50 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                      >
                        <ChevronRight size={16} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Training & Puzzles */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 space-y-6">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Puzzle Assignments</h4>
                <button 
                  onClick={assignPuzzles}
                  className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors"
                >
                  <RefreshCw size={14} />
                </button>
              </div>

              {puzzles.length > 0 ? (
                <div className="space-y-3">
                  {puzzles.map(puzzle => (
                    <div key={puzzle.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 group">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                          {puzzle.theme}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">#{puzzle.puzzle_id}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-800 mb-3">Rating: {puzzle.rating}</p>
                      <a 
                        href={`https://lichess.org/training/${puzzle.puzzle_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600 uppercase tracking-widest flex items-center justify-center gap-2 hover:border-blue-300 hover:text-blue-600 transition-all group-hover:shadow-sm"
                      >
                        Solve on Lichess <ChevronRight size={12} />
                      </a>
                    </div>
                  ))}
                  <button
                    onClick={assignPuzzles}
                    className="w-full py-3 border-2 border-dashed border-slate-200 rounded-2xl text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:border-blue-200 hover:text-blue-500 transition-all mt-2"
                  >
                    Assign More Puzzles
                  </button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Target size={30} className="mx-auto text-slate-200 mb-3" />
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No active puzzles</p>
                  <button
                    onClick={assignPuzzles}
                    className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest"
                  >
                    Generate Now
                  </button>
                </div>
              )}
            </div>

            <div className="bg-gradient-to-br from-fuchsia-500 to-purple-600 p-8 rounded-[2.5rem] text-white shadow-lg shadow-purple-500/20">
              <TrendingUp size={24} className="mb-4 text-fuchsia-200" />
              <h4 className="text-lg font-bold mb-1">Growth Tracking</h4>
              <p className="text-xs text-fuchsia-100 font-medium mb-4">Last 30 games show a 65% win rate in rapid games. Tactics are improving!</p>
              <div className="p-4 bg-white/10 rounded-2xl border border-white/10">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-bold uppercase opacity-60">Accuracy Trend</span>
                  <span className="text-xs font-bold">+4.2%</span>
                </div>
                <div className="h-1 bg-white/20 rounded-full">
                  <div className="h-full bg-white w-2/3 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChessIntelligencePanel;
