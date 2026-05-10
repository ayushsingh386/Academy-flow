 
import React, { useState } from 'react';
import { Sparkles, BookOpen, MessageSquare, TrendingUp, Loader2, Copy, Check, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

type AiMode = 'lesson-plan' | 'parent-update' | 'demo-summary' | 'churn-risk';

interface LessonWeek {
  week: number; theme: string; topics: string[]; exercises: string[]; homework: string;
}
interface LessonPlan {
  goal: string; weeks: LessonWeek[]; resources: string[]; milestones: string[];
}

interface ChurnAnalysis {
  risk_score: number; status: 'LOW' | 'MEDIUM' | 'HIGH'; indicators: string[]; recommendation: string;
}

interface Props {
  studentId: string;
  studentName: string;
  demoId?: string;
  demoNotes?: string;
  defaultMode?: AiMode;
}

const AiInsightsPanel: React.FC<Props> = ({ studentId, demoId, defaultMode = 'lesson-plan' }) => {
  const [mode, setMode] = useState<AiMode>(defaultMode);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const [lessonPlan, setLessonPlan]     = useState<LessonPlan | null>(null);
  const [parentMsg, setParentMsg]       = useState<string | null>(null);
  const [demoSummary, setDemoSummary]   = useState<any | null>(null);
  const [churnRisk, setChurnRisk]       = useState<ChurnAnalysis | null>(null);
  const [expandedWeek, setExpandedWeek] = useState<number | null>(0);
  const [copied, setCopied]             = useState(false);

  const generate = async () => {
    setLoading(true);
    
    try {
      if (mode === 'lesson-plan') {
        const res = await fetchWithAuth('/ai/lesson-plan', {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId }),
        });
        setLessonPlan(res.plan);
      } else if (mode === 'parent-update') {
        const res = await fetchWithAuth('/ai/parent-update', {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId }),
        });
        setParentMsg(res.message);
      } else if (mode === 'demo-summary' && demoId) {
        const res = await fetchWithAuth('/ai/demo-summary', {
          method: 'POST',
          body: JSON.stringify({ demo_id: demoId }),
        });
        setDemoSummary(res);
      } else if (mode === 'churn-risk') {
        const res = await fetchWithAuth('/ai/predict-churn', {
          method: 'POST',
          body: JSON.stringify({ student_id: studentId }),
        });
        setChurnRisk(res);
      }
    } catch (e: any) {
      toast(e.message || 'AI generation failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const MODES: { id: AiMode; label: string; icon: React.FC<any>; color: string; desc: string }[] = [
    { id: 'lesson-plan',   label: 'Lesson Plan',     icon: BookOpen,      color: 'blue',   desc: 'Generate a 4-week structured training plan' },
    { id: 'parent-update', label: 'Parent Update',   icon: MessageSquare, color: 'emerald',desc: 'Draft a WhatsApp progress update for parent' },
    { id: 'churn-risk',    label: 'Churn Risk',      icon: AlertTriangle, color: 'rose',   desc: 'Predict dropout probability & red flags' },
    ...(demoId ? [{ id: 'demo-summary' as AiMode, label: 'Demo Summary', icon: TrendingUp, color: 'purple', desc: 'Summarize coach demo notes with AI' }] : []),
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-gradient-to-br from-fuchsia-500 to-purple-600 rounded-xl flex items-center justify-center">
          <Sparkles size={15} className="text-white" />
        </div>
        <div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">AI Assistant</p>
          <p className="text-sm font-bold text-gray-800">Powered by Gemini</p>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="grid gap-2">
        {MODES.map(m => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all ${
              mode === m.id
                ? `border-${m.color}-300 bg-${m.color}-50`
                : 'border-gray-100 bg-white hover:border-gray-200'
            }`}
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center bg-${m.color}-100`}>
              <m.icon size={15} className={`text-${m.color}-600`} />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800">{m.label}</p>
              <p className="text-[11px] text-gray-400">{m.desc}</p>
            </div>
          </button>
        ))}
      </div>

      

      {/* Generate Button */}
      <button
        onClick={generate}
        disabled={loading}
        className="w-full py-3 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-purple-200 hover:-translate-y-0.5 transition-all disabled:opacity-60 active:scale-[0.98]"
      >
        {loading ? <><Loader2 size={14} className="animate-spin" /> Generating...</> : <><Sparkles size={14} /> Generate {MODES.find(m => m.id === mode)?.label}</>}
      </button>

      {/* Lesson Plan Output */}
      {mode === 'lesson-plan' && lessonPlan && (
        <div className="space-y-3">
          <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl">
            <p className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-1">Goal</p>
            <p className="text-sm font-bold text-blue-900">{lessonPlan.goal}</p>
          </div>
          {lessonPlan.weeks?.map((w, i) => (
            <div key={i} className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
              <button
                onClick={() => setExpandedWeek(expandedWeek === i ? null : i)}
                className="w-full flex items-center justify-between p-4 text-left"
              >
                <div>
                  <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Week {w.week}</span>
                  <p className="font-bold text-gray-800 text-sm">{w.theme}</p>
                </div>
                {expandedWeek === i ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
              </button>
              {expandedWeek === i && (
                <div className="px-4 pb-4 space-y-3 border-t border-gray-50">
                  <div className="pt-3">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">Topics</p>
                    <ul className="space-y-1">
                      {w.topics?.map((t, j) => <li key={j} className="text-xs font-medium text-gray-700 flex gap-2"><span className="text-blue-500">•</span>{t}</li>)}
                    </ul>
                  </div>
                  {w.homework && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Homework</p>
                      <p className="text-xs text-gray-600 font-medium">{w.homework}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {lessonPlan.milestones?.length > 0 && (
            <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">Milestones</p>
              {lessonPlan.milestones.map((m, i) => (
                <p key={i} className="text-xs font-medium text-emerald-800 flex gap-2"><Check size={11} className="mt-0.5 shrink-0" />{m}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Parent Update Output */}
      {mode === 'parent-update' && parentMsg && (
        <div className="relative p-4 bg-gray-50 border border-gray-100 rounded-2xl space-y-3">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">WhatsApp Message</p>
          <p className="text-sm text-gray-800 font-medium leading-relaxed whitespace-pre-line">{parentMsg}</p>
          <button
            onClick={() => copyText(parentMsg)}
            className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors"
          >
            {copied ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy Message</>}
          </button>
        </div>
      )}

      {/* Demo Summary Output */}
      {mode === 'demo-summary' && demoSummary && (
        <div className="space-y-3">
          <div className="p-4 bg-purple-50 border border-purple-100 rounded-2xl">
            <p className="text-xs font-bold text-purple-500 uppercase tracking-wider mb-1">Summary</p>
            <p className="text-sm text-purple-900 font-medium">{demoSummary.summary}</p>
          </div>
          {[
            { label: 'Recommended Batch', val: demoSummary.recommended_batch, color: 'blue' },
            { label: 'Coach Recommendation', val: demoSummary.coach_recommendation, color: 'emerald' },
            { label: 'Parent-friendly note', val: demoSummary.parent_friendly_note, color: 'amber' },
          ].map(({ label, val, color }) => val && (
            <div key={label} className={`p-3 bg-${color}-50 border border-${color}-100 rounded-xl`}>
              <p className={`text-[10px] font-bold text-${color}-500 uppercase tracking-wider mb-1`}>{label}</p>
              <p className={`text-xs font-medium text-${color}-900`}>{val}</p>
            </div>
          ))}
          {demoSummary.next_steps?.length > 0 && (
            <div className="p-3 bg-white border border-gray-100 rounded-xl">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Next Steps</p>
              {demoSummary.next_steps.map((s: string, i: number) => (
                <p key={i} className="text-xs text-gray-700 font-medium flex gap-2 mb-1"><span className="text-gray-400">{i + 1}.</span>{s}</p>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Churn Risk Output */}
      {mode === 'churn-risk' && churnRisk && (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
          <div className={`p-4 rounded-2xl border ${
            churnRisk.status === 'HIGH' ? 'bg-rose-50 border-rose-100' :
            churnRisk.status === 'MEDIUM' ? 'bg-amber-50 border-amber-100' :
            'bg-emerald-50 border-emerald-100'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <p className={`text-xs font-bold uppercase tracking-wider ${
                churnRisk.status === 'HIGH' ? 'text-rose-600' :
                churnRisk.status === 'MEDIUM' ? 'text-amber-600' :
                'text-emerald-600'
              }`}>Risk Level: {churnRisk.status}</p>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className={`w-3 h-1.5 rounded-full ${
                    i <= (churnRisk.risk_score / 20) 
                      ? (churnRisk.status === 'HIGH' ? 'bg-rose-500' : churnRisk.status === 'MEDIUM' ? 'bg-amber-500' : 'bg-emerald-500')
                      : 'bg-gray-200'
                  }`} />
                ))}
              </div>
            </div>
            <p className="text-sm font-bold text-gray-900 leading-snug">{churnRisk.recommendation}</p>
          </div>

          <div className="p-4 bg-white border border-gray-100 rounded-2xl">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Red Flags & Indicators</p>
            <div className="space-y-2">
              {churnRisk.indicators?.map((ind, i) => (
                <div key={i} className="flex gap-2 text-xs font-medium text-gray-700">
                  <span className="text-rose-400 font-bold">!</span>
                  {ind}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiInsightsPanel;
