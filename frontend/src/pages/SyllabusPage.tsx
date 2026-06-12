import React, { useState, useEffect } from 'react';
import { BookOpen, Target, Trophy, Brain, Plus, Search, MoreVertical, Edit2, Trash2, X, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import type { CurriculumModule, Student, StudentProgress } from '../types';
import { cn } from '../lib/utils';

const CATEGORIES = [
  { id: 'opening',  label: 'Opening',  icon: BookOpen,  color: 'text-blue-600 bg-blue-50' },
  { id: 'tactics',  label: 'Tactics',  icon: Target,    color: 'text-rose-600 bg-rose-50' },
  { id: 'endgame',  label: 'Endgame',  icon: Trophy,    color: 'text-emerald-600 bg-emerald-50' },
  { id: 'strategy', label: 'Strategy', icon: Brain,     color: 'text-purple-600 bg-purple-50' },
] as const;

const LEVELS = [1, 2, 3, 4];
const LEVEL_LABELS: Record<number, string> = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced', 4: 'Expert' };

const DEFAULT_TOPICS = [
  { level: 'Beginner', title: 'Board Setup and Coordinates', description: 'Understanding files, ranks, and placing pieces.' },
  { level: 'Beginner', title: 'Piece Movements and Values', description: 'How each piece moves and their relative points.' },
  { level: 'Beginner', title: 'Check, Checkmate, and Stalemate', description: 'Winning and drawing conditions.' },
  { level: 'Beginner', title: 'Special Moves (Castling, En Passant)', description: 'Advanced basic rules.' },
  { level: 'Beginner', title: 'Basic Opening Principles', description: 'Control the center, develop pieces, king safety.' },
  { level: 'Beginner', title: 'Simple Checkmates (Ladder, KQ vs K)', description: 'Mating an alone king.' },
  { level: 'Intermediate', title: 'Tactics: Pins, Forks, and Skewers', description: 'Double attacks and exploiting pinned pieces.' },
  { level: 'Intermediate', title: 'Tactics: Discovered Attacks and Double Checks', description: 'Unleashing powerful hidden attacks.' },
  { level: 'Intermediate', title: 'Basic King and Pawn Endgames', description: 'Opposition and the square rule.' },
  { level: 'Intermediate', title: 'Controlling the Center & Outposts', description: 'Strategic piece placement.' },
  { level: 'Intermediate', title: 'Basic Checkmates (Rook vs King)', description: 'Using a single rook and king to mate.' },
  { level: 'Advance-A', title: 'Prophylaxis & Restricting the Opponent', description: 'Stopping enemy plans before they happen.' },
  { level: 'Advance-A', title: 'Positional Sacrifices', description: 'Giving up material for long-term strategic advantage.' },
  { level: 'Advance-B', title: 'Complex Rook Endgames (Lucena/Philidor)', description: 'Essential theoretical rook endings.' },
  { level: 'Expert', title: 'Candidate Moves Calculation', description: 'Structuring calculation trees deeply.' },
  { level: 'Master', title: 'Minor Piece Endgames', description: 'Knight vs Bishop imbalances.' },
];

const SyllabusPage: React.FC = () => {
  const [modules, setModules] = useState<CurriculumModule[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [view, setView] = useState<'modules' | 'progress'>('modules');
  
  // Progress view state
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentProgress, setStudentProgress] = useState<StudentProgress[]>([]);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<CurriculumModule | null>(null);
  const [formData, setFormData] = useState<Partial<CurriculumModule>>({ 
    level: 1, 
    title: '', 
    description: '', 
    category: 'tactics' 
  });
  const [saving, setSaving] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  useEffect(() => {
    loadModules();
    if (view === 'progress') loadStudents();
  }, [view]);

  const loadModules = async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/curriculum/modules');
      setModules(data);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to load curriculum', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadStudents = async () => {
    try {
      const data = await fetchWithAuth('/students');
      const mapped = (data || []).map((s: any) => ({
        ...s,
        student_name: s.name || s.student_name || ''
      }));
      setStudents(mapped);
    } catch (err: unknown) {
      toast('Failed to load students', 'error');
    }
  };

  const loadStudentProgress = async (studentId: string) => {
    try {
      const data = await fetchWithAuth(`/curriculum/progress/${studentId}`);
      setStudentProgress(data);
    } catch (err: unknown) {
      toast('Failed to load student progress', 'error');
    }
  };

  const handleOpenModal = (mod?: CurriculumModule) => {
    if (mod) {
      setEditingModule(mod);
      setFormData(mod);
    } else {
      setEditingModule(null);
      setFormData({ level: 1, title: '', description: '', category: 'tactics' });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingModule) {
        await fetchWithAuth(`/curriculum/modules/${editingModule.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData),
        });
      } else {
        await fetchWithAuth('/curriculum/modules', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
      }
      setIsModalOpen(false);
      loadModules();
      toast('Curriculum updated successfully', 'success');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to save module', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this module?')) return;
    try {
      await fetchWithAuth(`/curriculum/modules/${id}`, { method: 'DELETE' });
      loadModules();
    } catch (err: unknown) {
      toast('Failed to delete module', 'error');
    }
  };

  const handleLoadDefaults = async () => {
    try {
      setSaving(true);
      for (const topic of DEFAULT_TOPICS) {
        // Map "Beginner" string back to number 1, etc. if needed
        // But for now let's just use the level mapping
        const levelMap: Record<string, number> = { 'Beginner': 1, 'Intermediate': 2, 'Advance-A': 3, 'Advance-B': 3, 'Expert': 4, 'Master': 4 };
        await fetchWithAuth('/curriculum/modules', {
          method: 'POST',
          body: JSON.stringify({
            title: topic.title,
            description: topic.description,
            level: levelMap[topic.level] || 1,
            category: 'tactics' // Default category
          })
        });
      }
      loadModules();
      toast('Default curriculum loaded', 'success');
    } catch (err: unknown) {
      toast('Failed to load defaults', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateProgress = async (moduleId: string, status: string) => {
    if (!selectedStudent) return;
    try {
      await fetchWithAuth('/curriculum/progress', {
        method: 'POST',
        body: JSON.stringify({ 
          student_id: selectedStudent.id, 
          module_id: moduleId, 
          status 
        })
      });
      loadStudentProgress(selectedStudent.id);
      toast('Progress updated', 'success');
    } catch (err: unknown) {
      toast('Failed to update progress', 'error');
    }
  };

  const [selectedLevel, setSelectedLevel] = useState<number | 'All'>('All');

  const filteredModules = modules.filter(m => {
    const matchesSearch = m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         m.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = selectedLevel === 'All' || m.level === selectedLevel;
    return matchesSearch && matchesLevel;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <BookOpen className="text-primary" size={24} />
            Curriculum Management
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">Comprehensive Curriculum by Level</p>
        </div>
        <div className="flex items-center gap-3 relative">
          {modules.length === 0 && (
            <button 
              onClick={handleLoadDefaults}
              className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all shadow-sm active:scale-95"
            >
              Load Defaults
            </button>
          )}
          <button 
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-800 transition-all shadow-lg active:scale-95 group"
          >
            <Plus size={14} className="group-hover:rotate-90 transition-transform" /> 
            Add Topic
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-1 border-b border-slate-100">
          <button 
            onClick={() => setView('modules')}
            className={cn(
              "px-6 py-3 text-sm font-bold border-b-2 transition-all",
              view === 'modules' ? "border-primary text-primary" : "border-transparent text-slate-400"
            )}
          >
            Modules & Lessons
          </button>
          <button 
            onClick={() => setView('progress')}
            className={cn(
              "px-6 py-3 text-sm font-bold border-b-2 transition-all",
              view === 'progress' ? "border-primary text-primary" : "border-transparent text-slate-400"
            )}
          >
            Student Tracking
          </button>
        </div>

        {view === 'modules' && (
          <>
            <div className="bg-white p-2 rounded-[2rem] border border-slate-100 shadow-sm flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedLevel('All')}
                className={cn(
                  "px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all",
                  selectedLevel === 'All' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-50'
                )}
              >
                All Levels
              </button>
              {LEVELS.map(level => (
                <button
                  key={level}
                  onClick={() => setSelectedLevel(level)}
                  className={cn(
                    "px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all",
                    selectedLevel === level ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-50'
                  )}
                >
                  {LEVEL_LABELS[level]}
                </button>
              ))}
            </div>

            <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" size={18} />
                <input
                  type="text"
                  placeholder="Search modules..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-transparent focus:border-primary focus:bg-white rounded-2xl text-sm font-bold outline-none transition-all placeholder:font-medium placeholder:text-slate-300"
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Content Area */}
      <div className="space-y-8">
        {loading ? (
          <div className="bg-white rounded-[3rem] border border-slate-100 p-20 flex flex-col items-center justify-center">
             <Loader2 className="animate-spin text-primary mb-4" size={32} />
             <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading curriculum...</p>
          </div>
        ) : view === 'modules' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4 px-6">
              <div className="h-px flex-1 bg-slate-100" />
              <h2 className="text-[10px] font-bold text-slate-900 uppercase tracking-[0.4em] italic">
                {selectedLevel === 'All' ? 'All' : `${LEVEL_LABELS[selectedLevel as number]} Curriculum`}
              </h2>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            {filteredModules.length === 0 ? (
              <div className="bg-white rounded-[3rem] border border-slate-100 p-20 text-center">
                <p className="text-sm font-bold text-slate-400">No modules found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredModules.map((mod) => {
                  const category = CATEGORIES.find(c => c.id === mod.category);
                  const Icon = category?.icon || BookOpen;
                  return (
                    <div key={mod.id} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all group relative overflow-hidden flex flex-col">
                      <div className="relative flex flex-col h-full">
                        <div className="flex justify-between items-start mb-6">
                          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg", category?.color)}>
                             <Icon size={20} />
                          </div>
                          
                          <div className="relative">
                            <button 
                              onClick={() => setActiveMenu(activeMenu === mod.id ? null : mod.id)}
                              className="p-2 text-slate-300 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                            >
                              <MoreVertical size={18} />
                            </button>

                            {activeMenu === mod.id && (
                              <>
                                <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20">
                                  <button 
                                    onClick={() => { handleOpenModal(mod); setActiveMenu(null); }}
                                    className="w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-slate-600 hover:text-primary hover:bg-primary/5 flex items-center gap-3 transition-colors"
                                  >
                                    <Edit2 size={14} /> Edit Module
                                  </button>
                                  <button 
                                    onClick={() => { handleDelete(mod.id); setActiveMenu(null); }}
                                    className="w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                                  >
                                    <Trash2 size={14} /> Delete Module
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 tracking-tight mb-3 leading-tight">{mod.title}</h3>
                        <p className="text-xs font-medium text-slate-500 leading-relaxed flex-1">
                          {mod.description}
                        </p>

                        <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                           <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">
                             Level {mod.level} • {category?.label}
                           </span>
                           <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-lg" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Progress View */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Student List */}
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-6 overflow-hidden flex flex-col h-[600px]">
              <h3 className="text-[10px] font-bold text-slate-900 uppercase tracking-widest mb-4 px-2">Students</h3>
              
              {/* Student Search */}
              <div className="relative group mb-4 px-2">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" size={14} />
                <input
                  type="text"
                  placeholder="Search students..."
                  value={studentSearchTerm}
                  onChange={(e) => setStudentSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50/50 border border-transparent focus:border-primary focus:bg-white rounded-xl text-xs font-bold outline-none transition-all placeholder:font-medium placeholder:text-slate-300 text-slate-900"
                />
              </div>

              <div className="overflow-y-auto custom-scrollbar flex-1 space-y-2">
                {students
                  .filter(s => s.student_name.toLowerCase().includes(studentSearchTerm.toLowerCase()))
                  .map(s => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedStudent(s); loadStudentProgress(s.id); }}
                      className={cn(
                        "w-full text-left p-4 rounded-2xl transition-all",
                        selectedStudent?.id === s.id ? "bg-slate-900 text-white shadow-lg" : "hover:bg-slate-50 text-slate-600"
                      )}
                    >
                      <div className="font-bold text-sm">{s.student_name}</div>
                      <div className={cn("text-[10px] font-bold uppercase opacity-60", selectedStudent?.id === s.id ? "text-slate-300" : "text-slate-400")}>
                        {s.level}
                      </div>
                    </button>
                  ))}
              </div>
            </div>

            {/* Progress Grid */}
            <div className="lg:col-span-2 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 min-h-[600px]">
              {!selectedStudent ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <BookOpen size={48} className="text-slate-100 mb-4" />
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Select a student to view progress</p>
                </div>
              ) : (
                <div className="space-y-8">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{selectedStudent.student_name}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Curriculum Mastery</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {modules.map(mod => {
                      const progress = studentProgress.find(p => p.module_id === mod.id);
                      const status = progress?.status || 'not_started';
                      
                      return (
                        <div key={mod.id} className="p-5 rounded-3xl border border-slate-100 bg-slate-50/50 space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{mod.category}</span>
                            <select
                              value={status}
                              onChange={(e) => updateProgress(mod.id, e.target.value)}
                              className={cn(
                                "text-[9px] font-bold uppercase tracking-widest rounded-lg px-2 py-1 outline-none transition-all",
                                status === 'completed' ? "bg-emerald-100 text-emerald-700" :
                                status === 'in_progress' ? "bg-amber-100 text-amber-700" :
                                "bg-slate-200 text-slate-500"
                              )}
                            >
                              <option value="not_started">Not Started</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                            </select>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm leading-tight">{mod.title}</h4>
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full transition-all duration-500",
                                status === 'completed' ? "w-full bg-emerald-500" :
                                status === 'in_progress' ? "w-1/2 bg-amber-500" :
                                "w-0"
                              )}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300 overflow-hidden border border-slate-100">
            {/* Header */}
            <div className="flex justify-between items-center px-10 py-8 bg-slate-900 text-white shrink-0">
              <div>
                <h2 className="text-xl font-bold italic uppercase tracking-tight">{editingModule ? 'Edit Module' : 'Add Module'}</h2>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">Curriculum Management</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="p-10 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white" data-lenis-prevent>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Level <span className="text-rose-400">*</span></label>
                    <select 
                      value={formData.level}
                      onChange={e => setFormData({...formData, level: Number(e.target.value)})}
                      required
                      className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all appearance-none"
                    >
                      {LEVELS.map(l => <option key={l} value={l}>Level {l}</option>)}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Category <span className="text-rose-400">*</span></label>
                    <select 
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value as any})}
                      required
                      className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all appearance-none"
                    >
                      {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Module Title <span className="text-rose-400">*</span></label>
                  <input 
                    type="text"
                    value={formData.title}
                    onChange={e => setFormData({...formData, title: e.target.value})}
                    required
                    placeholder="e.g. Basic Opening Principles"
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Description</label>
                  <textarea 
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    placeholder="Details about this module..."
                    rows={4}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all resize-none"
                  />
                </div>
              </div>
              
              <div className="pt-6 px-10 pb-10 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-50 shrink-0">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all">Cancel</button>
                <button type="submit" disabled={saving} className="px-10 py-4 bg-slate-900 text-white text-[11px] font-bold uppercase tracking-widest rounded-2xl hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-slate-900/10 flex items-center justify-center min-w-[140px]">
                  {saving ? <Loader2 className="animate-spin" size={18} /> : 'Save Module'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.1); }
      `}</style>
    </div>
  );
};

export default SyllabusPage;
