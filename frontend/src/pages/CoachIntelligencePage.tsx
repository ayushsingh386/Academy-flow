import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Calendar, Clock, Target, TrendingUp, Sparkles, 
  Save, Plus, Trash2, Shield, Info, Brain
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

interface SlotTemplate {
  id: string;
  day_of_week: number;
  slot_start: string;
  slot_end: string;
  slot_type: string;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const CoachIntelligencePage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [templates, setTemplates] = useState<SlotTemplate[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'schedule' | 'intelligence'>('schedule');

  useEffect(() => {
    const load = async () => {
      try {
        const [templatesData, profileData] = await Promise.all([
          fetchWithAuth(`/coach-intelligence/availability-templates/${user?.id}`),
          fetchWithAuth(`/coach-intelligence/profile/${user?.id}`)
        ]);
        setTemplates(templatesData);
        setProfile(profileData);
      } catch (err) {
        console.error('Failed to load coach intelligence data', err);
      } finally {
        setLoading(false);
      }
    };
    if (user?.id) load();
  }, [user?.id]);

  const addTemplate = () => {
    const newSlot: SlotTemplate = {
      id: `temp-${Date.now()}`,
      day_of_week: 1, // Monday
      slot_start: '10:00',
      slot_end: '11:00',
      slot_type: 'demo'
    };
    setTemplates([...templates, newSlot]);
  };

  const updateTemplate = (id: string, field: keyof SlotTemplate, value: any) => {
    setTemplates(templates.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const removeTemplate = (id: string) => {
    setTemplates(templates.filter(t => t.id !== id));
  };

  const saveTemplates = async () => {
    // Basic validation
    const invalidSlots = templates.filter(t => t.slot_start >= t.slot_end);
    if (invalidSlots.length > 0) {
      toast('One or more slots have invalid times (Start must be before End)', 'error');
      return;
    }

    setSaving(true);
    try {
      await fetchWithAuth('/coach-intelligence/availability-templates', {
        method: 'POST',
        body: JSON.stringify(templates.map(t => ({ ...t, coach_id: user?.id })))
      });
      toast('Schedule synchronized successfully!', 'success');
    } catch (err: any) {
      toast(err.message || 'Failed to save schedule', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="h-[80vh] flex items-center justify-center">
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
        <Sparkles className="text-blue-600" size={32} />
      </motion.div>
    </div>
  );

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-4">
            <Brain className="text-blue-600" size={36} />
            Coach Intelligence
          </h1>
          <p className="text-slate-500 font-medium mt-1">Optimize your scheduling and track conversion performance.</p>
        </div>

        <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
          <button 
            onClick={() => setActiveTab('schedule')}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${activeTab === 'schedule' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            My Schedule
          </button>
          <button 
            onClick={() => setActiveTab('intelligence')}
            className={`px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${activeTab === 'intelligence' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Intelligence
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'schedule' ? (
          <motion.div 
            key="schedule"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Stats Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-ag border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Slots</p>
                <p className="text-3xl font-black text-slate-900 mt-1">{templates.length}</p>
              </div>
              <div className="bg-white p-6 rounded-ag border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Demos / Week</p>
                <p className="text-3xl font-black text-slate-900 mt-1">{templates.filter(t => t.slot_type === 'demo').length}</p>
              </div>
              <div className="bg-white p-6 rounded-ag border border-slate-100 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Expertise</p>
                <p className="text-3xl font-black text-blue-600 mt-1 uppercase italic">{profile?.expertise_level || 'N/A'}</p>
              </div>
            </div>

            {/* Template Manager */}
            <div className="bg-white rounded-ag border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-50 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Availability Templates</h3>
                  <p className="text-xs text-slate-400 font-medium">Recurring slots generated every 2 weeks.</p>
                </div>
                <button 
                  onClick={addTemplate}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs hover:shadow-lg transition-all active:scale-95"
                >
                  <Plus size={16} /> Add Slot
                </button>
              </div>

              <div className="divide-y divide-slate-50">
                {templates.length === 0 ? (
                  <div className="p-12 text-center">
                    <Calendar className="mx-auto text-slate-200 mb-4" size={48} />
                    <p className="text-slate-400 font-medium italic">No availability templates defined yet.</p>
                  </div>
                ) : (
                  templates.map(slot => (
                    <div key={slot.id} className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 group hover:bg-slate-50/50 transition-all">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 flex-1 w-full">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Day</label>
                          <select 
                            value={slot.day_of_week}
                            onChange={(e) => updateTemplate(slot.id, 'day_of_week', parseInt(e.target.value))}
                            className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 text-sm font-semibold focus:ring-2 focus:ring-blue-500/20"
                          >
                            {DAYS.map((day, idx) => <option key={idx} value={idx}>{day}</option>)}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Start</label>
                          <input 
                            type="time" 
                            value={slot.slot_start}
                            onChange={(e) => updateTemplate(slot.id, 'slot_start', e.target.value)}
                            className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 text-sm font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">End</label>
                          <input 
                            type="time" 
                            value={slot.slot_end}
                            onChange={(e) => updateTemplate(slot.id, 'slot_end', e.target.value)}
                            className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 text-sm font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Type</label>
                          <select 
                            value={slot.slot_type}
                            onChange={(e) => updateTemplate(slot.id, 'slot_type', e.target.value)}
                            className="w-full bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 text-sm font-semibold"
                          >
                            <option value="demo">Demo Session</option>
                            <option value="class">Regular Class</option>
                            <option value="buffer">Buffer Time</option>
                          </select>
                        </div>
                      </div>
                      <button 
                        onClick={() => removeTemplate(slot.id)}
                        className="p-2.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {templates.length > 0 && (
                <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
                  <button 
                    onClick={saveTemplates}
                    disabled={saving}
                    className="flex items-center gap-2 px-8 py-3 bg-slate-900 text-white rounded-xl font-bold text-sm shadow-xl shadow-slate-900/10 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {saving ? <Sparkles className="animate-spin" size={18} /> : <Save size={18} />}
                    {saving ? 'Synchronizing...' : 'Save Changes'}
                  </button>
                </div>
              )}
            </div>

            {/* Info Box */}
            <div className="p-6 bg-blue-50 border border-blue-100 rounded-ag flex gap-4">
              <Info className="text-blue-600 shrink-0" size={24} />
              <div>
                <p className="text-sm font-bold text-blue-900">How Slot Generation Works</p>
                <p className="text-xs text-blue-700/70 mt-1 leading-relaxed">
                  Our system automatically generates actual booking slots for the next 14 days every night at midnight. 
                  Changes made here will be reflected in the next generation cycle. 
                  Use "Overrides" in the main calendar for one-off adjustments.
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="intelligence"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Intelligence Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Conversion Card */}
              <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-slate-900/30">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-[80px]" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-12">
                    <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                      <Target className="text-blue-400" size={28} />
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Demo Conversion</p>
                      <p className="text-4xl font-black italic">{profile?.demo_conversion_rate ? `${(profile.demo_conversion_rate * 100).toFixed(1)}%` : '—'}</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
                        <span>Academy Average</span>
                        <span>42.5%</span>
                      </div>
                      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${(profile?.demo_conversion_rate || 0.4) * 100}%` }}
                          className="h-full bg-gradient-to-r from-blue-600 to-indigo-500"
                        />
                      </div>
                    </div>
                    
                    <div className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-4">
                      <TrendingUp className="text-emerald-400" size={20} />
                      <p className="text-[11px] font-medium text-slate-300">Your conversion rate is <span className="text-emerald-400 font-black">+4.2% higher</span> than last month.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Feedback Snapshot */}
              <div className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-black text-slate-900 italic tracking-tight uppercase">Feedback Snapshot</h3>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-lg text-[10px] font-black">
                    <Sparkles size={12} />
                    AI SUMMARY
                  </div>
                </div>

                <div className="space-y-6">
                  {[
                    { label: 'Explanations', score: 4.8 },
                    { label: 'Punctuality', score: 4.9 },
                    { label: 'Engagement', score: 4.2 },
                  ].map(stat => (
                    <div key={stat.label}>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">{stat.label}</span>
                        <span className="text-sm font-black text-slate-900">{stat.score}/5.0</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${(stat.score / 5) * 100}%` }} />
                      </div>
                    </div>
                  ))}

                  <div className="pt-4 mt-4 border-t border-slate-50 italic text-[11px] text-slate-400 leading-relaxed">
                    "Parents consistently praise your clear explanations for beginners, but suggest slightly more interactive puzzles for elite students."
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Snapshot */}
            <div className="bg-white p-8 rounded-ag border border-slate-100 shadow-sm">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.3em] mb-8">Operational Performance</h3>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Avg. Rating</p>
                  <p className="text-2xl font-black text-slate-900">{profile?.avg_demo_rating ? profile.avg_demo_rating.toFixed(1) : '4.5'}<span className="text-sm text-slate-300 ml-1">/ 5.0</span></p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Student Retention</p>
                  <p className="text-2xl font-black text-slate-900">92%</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Current Students</p>
                  <p className="text-2xl font-black text-slate-900">{profile?.current_student_count || 0}<span className="text-sm text-slate-300 ml-1">/ {profile?.max_students || 30}</span></p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Capacity</p>
                  <p className="text-2xl font-black text-slate-900">{Math.round(((profile?.current_student_count || 0) / (profile?.max_students || 30)) * 100)}%</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CoachIntelligencePage;
