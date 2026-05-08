import React, { useState, useEffect } from 'react';
import { BookOpen, Plus, Search, Edit2, Trash2, X, Loader2, MoreVertical } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

export interface SyllabusTopic {
  id: string;
  level: string;
  title: string;
  description: string;
  created_at: string;
}

const LEVELS = ['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'];

const LEVEL_LABELS: Record<string, string> = {
  'All': 'All',
  'Beginner': 'Beg',
  'Adv Beginner': 'Adv Beg',
  'Intermediate': 'Intermediate',
  'Semi-Advance': 'Semi-Adv',
  'Advance-A': 'Adv A',
  'Advance-B': 'Adv B',
  'Expert': 'Expert',
  'Master': 'Master'
};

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
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SyllabusTopic | null>(null);
  const [formData, setFormData] = useState({ level: 'Beginner', title: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  useEffect(() => {
    loadTopics();
  }, []);

  const loadTopics = async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/syllabus');
      setTopics(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred';
      toast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (topic?: SyllabusTopic) => {
    if (topic) {
      setEditingTopic(topic);
      setFormData({ level: topic.level, title: topic.title, description: topic.description || '' });
    } else {
      setEditingTopic(null);
      setFormData({ level: 'Beginner', title: '', description: '' });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingTopic) {
        await fetchWithAuth(`/syllabus/${editingTopic.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData),
        });
      } else {
        await fetchWithAuth('/syllabus', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
      }
      setIsModalOpen(false);
      loadTopics();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to save syllabus topic');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this topic? It will be removed from all student progress trackers.')) return;
    try {
      await fetchWithAuth(`/syllabus/${id}`, { method: 'DELETE' });
      loadTopics();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to delete topic');
    }
  };

  const handleLoadDefaults = async () => {
    if (!window.confirm('This will load the standard syllabus topics. Continue?')) return;
    try {
      setLoading(true);
      await fetchWithAuth('/syllabus/bulk', {
        method: 'POST',
        body: JSON.stringify({ topics: DEFAULT_TOPICS })
      });
      loadTopics();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to load default topics');
      setLoading(false);
    }
  };

  const [selectedLevel, setSelectedLevel] = useState<string>('All');

  const filteredTopics = topics.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         t.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         t.level.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = selectedLevel === 'All' || t.level === selectedLevel;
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
          {topics.length === 0 && (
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
        <div className="bg-white p-2 rounded-[2rem] border border-slate-100 shadow-sm flex flex-wrap gap-2">
          {['All', ...LEVELS].map(level => (
            <button
              key={level}
              onClick={() => setSelectedLevel(level)}
              className={`px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                selectedLevel === level 
                ? 'bg-slate-900 text-white shadow-lg' 
                : 'text-slate-400 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {LEVEL_LABELS[level] || level}
            </button>
          ))}
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" size={18} />
            <input
              type="text"
              placeholder="Search topics in this level..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-transparent focus:border-primary focus:bg-white rounded-2xl text-sm font-bold outline-none transition-all placeholder:font-medium placeholder:text-slate-300"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="space-y-8">
        {loading ? (
          <div className="bg-white rounded-[3rem] border border-slate-100 p-20 flex flex-col items-center justify-center">
             <Loader2 className="animate-spin text-primary mb-4" size={32} />
             <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading curriculum...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-4 px-6">
              <div className="h-px flex-1 bg-slate-100" />
              <h2 className="text-[10px] font-bold text-slate-900 uppercase tracking-[0.4em] italic">
                {selectedLevel === 'All' ? 'All' : `${selectedLevel} Curriculum`}
              </h2>
              <div className="h-px flex-1 bg-slate-100" />
            </div>

            {filteredTopics.length === 0 ? (
              <div className="bg-white rounded-[3rem] border border-slate-100 p-20 text-center animate-in fade-in duration-500">
                <div className="flex flex-col items-center gap-4">
                  <img 
                    src="/illustrations/empty-curriculum.png" 
                    alt="No Curriculum" 
                    className="w-64 h-64 object-contain opacity-80"
                  />
                  <div className="-mt-8">
                    <p className="text-sm font-bold text-slate-900 uppercase tracking-widest">No topics found for {selectedLevel}</p>
                    <p className="text-[11px] font-medium text-slate-400 mt-1">Start adding topics or load the standard syllabus</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTopics.map((topic) => (
                  <div key={topic.id} className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all group relative overflow-hidden flex flex-col">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
                    
                    <div className="relative flex flex-col h-full">
                      <div className="flex justify-between items-start mb-6">
                        <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-xl shadow-slate-900/10">
                           <BookOpen size={20} />
                        </div>
                        
                        <div className="relative">
                          <button 
                            onClick={() => setActiveMenu(activeMenu === topic.id ? null : topic.id)}
                            className="p-2 text-slate-300 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-all"
                          >
                            <MoreVertical size={18} />
                          </button>

                          {activeMenu === topic.id && (
                            <>
                              <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-20 animate-in fade-in zoom-in-95 duration-200">
                                <button 
                                  onClick={() => { handleOpenModal(topic); setActiveMenu(null); }}
                                  className="w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-slate-600 hover:text-primary hover:bg-primary/5 flex items-center gap-3 transition-colors"
                                >
                                  <Edit2 size={14} /> Edit Topic
                                </button>
                                <button 
                                  onClick={() => { handleDelete(topic.id); setActiveMenu(null); }}
                                  className="w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                                >
                                  <Trash2 size={14} /> Delete Topic
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 tracking-tight mb-3 leading-tight group-hover:text-primary transition-colors">{topic.title}</h3>
                      <p className="text-xs font-medium text-slate-500 leading-relaxed flex-1 italic">
                        {topic.description || 'No description provided.'}
                      </p>

                      <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                         <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">{topic.level}</span>
                         <div className="h-2 w-2 rounded-full bg-secondary shadow-lg shadow-secondary/20" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                <h2 className="text-xl font-bold italic uppercase tracking-tight">{editingTopic ? 'Edit Topic' : 'Add Topic'}</h2>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">Curriculum Management</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="p-10 space-y-6 overflow-y-auto flex-1 custom-scrollbar bg-white" data-lenis-prevent>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Level <span className="text-rose-400">*</span></label>
                  <select 
                    value={formData.level}
                    onChange={e => setFormData({...formData, level: e.target.value})}
                    required
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all appearance-none"
                  >
                    {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Topic Title <span className="text-rose-400">*</span></label>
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
                    placeholder="Details about this topic..."
                    rows={4}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium text-slate-900 outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all resize-none"
                  />
                </div>
              </div>
              
              <div className="pt-6 px-10 pb-10 flex flex-col sm:flex-row justify-end gap-3 border-t border-slate-50 shrink-0">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 hover:bg-slate-50 rounded-2xl transition-all">Cancel</button>
                <button type="submit" disabled={saving} className="px-10 py-4 bg-primary text-white text-[11px] font-bold uppercase tracking-widest rounded-2xl hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-primary/10 flex items-center justify-center min-w-[140px]">
                  {saving ? <Loader2 className="animate-spin" size={18} /> : 'Save Topic'}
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
