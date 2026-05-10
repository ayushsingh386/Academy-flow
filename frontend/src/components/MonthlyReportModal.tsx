import React, { useState } from 'react';
import { X, Send, Brain, Trophy, Target, MessageSquare, CheckCircle, FileText, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { MonthlyReport, Student } from '../types';
import { cn } from '../lib/utils';

interface MonthlyReportModalProps {
  report: MonthlyReport;
  student: Student;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({ report, student, isOpen, onClose, onUpdate }) => {
  const [coachNote, setCoachNote] = useState(report.coach_personal_note || '');
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  if (!isOpen) return null;

  const handleSaveNote = async () => {
    setIsSaving(true);
    try {
      await fetchWithAuth(`/reports/${report.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ coach_personal_note: coachNote })
      });
      toast('Progress saved', 'success');
      onUpdate();
    } catch (err: unknown) {
      toast('Failed to save note', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!window.confirm('This will generate the final PDF and make it visible to parents. Continue?')) return;
    setIsSaving(true);
    try {
      await fetchWithAuth(`/reports/${report.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ coach_personal_note: coachNote })
      });
      toast('Report published successfully!', 'success');
      onUpdate();
      onClose();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to publish report', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50/50 to-transparent">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-200">
              <Brain size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">AI Progress Report</h2>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                {student.student_name} • {report.report_month}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
            <X size={20} className="text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          
          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Attendance</p>
              <p className="text-xl font-bold text-slate-900">{report.attendance_percentage}%</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Rating Change</p>
              <p className={cn("text-xl font-bold", report.rating_change >= 0 ? "text-emerald-600" : "text-rose-600")}>
                {report.rating_change >= 0 ? '+' : ''}{report.rating_change}
              </p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Puzzles</p>
              <p className="text-xl font-bold text-slate-900">{report.puzzles_completed}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tournaments</p>
              <p className="text-xl font-bold text-slate-900">{report.tournaments_played}</p>
            </div>
          </div>

          {/* AI Summary */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-blue-600">
              <Brain size={18} />
              <h3 className="font-bold uppercase tracking-wider text-xs">AI Executive Summary</h3>
            </div>
            <div className="bg-blue-50/50 rounded-3xl p-6 border border-blue-100/50 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5">
                <Brain size={120} />
              </div>
              <p className="text-slate-700 leading-relaxed relative z-10 italic">
                "{report.ai_summary}"
              </p>
            </div>
          </section>

          {/* Strengths & Improvements */}
          <div className="grid md:grid-cols-2 gap-6">
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-emerald-600">
                <Trophy size={18} />
                <h3 className="font-bold uppercase tracking-wider text-xs">Key Strengths</h3>
              </div>
              <ul className="space-y-2">
                {report.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-3 p-3 bg-emerald-50/30 rounded-xl border border-emerald-100/50 text-sm text-slate-700">
                    <CheckCircle size={16} className="text-emerald-500 mt-0.5 shrink-0" />
                    {s}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2 text-amber-600">
                <Target size={18} />
                <h3 className="font-bold uppercase tracking-wider text-xs">Focus Areas</h3>
              </div>
              <ul className="space-y-2">
                {report.areas_for_improvement.map((a, i) => (
                  <li key={i} className="flex items-start gap-3 p-3 bg-amber-50/30 rounded-xl border border-amber-100/50 text-sm text-slate-700">
                    <div className="w-4 h-4 rounded-full bg-amber-500/20 flex items-center justify-center mt-0.5 shrink-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    </div>
                    {a}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Recommendations */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-purple-600">
              <Target size={18} />
              <h3 className="font-bold uppercase tracking-wider text-xs">Training Recommendations</h3>
            </div>
            <div className="bg-purple-50/30 rounded-2xl p-5 border border-purple-100/50 text-sm text-slate-700 leading-relaxed">
              {report.training_recommendations}
            </div>
          </section>

          {/* Coach Note */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-slate-900">
              <MessageSquare size={18} />
              <h3 className="font-bold uppercase tracking-wider text-xs">Add Personal Coach Note</h3>
            </div>
            <textarea
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              placeholder="Add a personal touch for the parents..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all min-h-[100px]"
            />
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-8 py-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
          <button
            onClick={() => window.open(report.pdf_url, '_blank')}
            disabled={!report.pdf_url}
            className="flex items-center gap-2 px-6 py-3 border border-slate-200 rounded-2xl text-sm font-bold text-slate-600 hover:bg-white transition-all disabled:opacity-50"
          >
            <FileText size={18} />
            View PDF
          </button>
          
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveNote}
              disabled={isSaving || report.status === 'published'}
              className="px-6 py-3 text-sm font-bold text-slate-600 hover:bg-white rounded-2xl border border-slate-200 transition-all disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              onClick={handlePublish}
              disabled={isSaving || report.status === 'published'}
              className="flex items-center gap-2 px-8 py-3 bg-slate-900 text-white rounded-2xl text-sm font-bold hover:brightness-110 transition-all shadow-lg shadow-slate-200 disabled:opacity-50 group"
            >
              {isSaving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Send size={18} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              )}
              {report.status === 'published' ? 'Published' : 'Publish to Parent'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MonthlyReportModal;
