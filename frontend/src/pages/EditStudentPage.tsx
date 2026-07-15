import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface StudentData {
  id: string;
  name: string;
  age: number;
  rating: number;
  level: string;
  parent_name?: string;
  phone?: string;
  email?: string;
  lichess_username?: string | null;
  fide_id?: string | null;
}

const EditStudentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [form, setForm] = useState({
    name: '',
    age: '',
    rating: '',
    level: 'Beginner',
    parent_name: '',
    phone: '',
    email: '',
    lichess_username: '',
    fide_id: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadStudent = async () => {
      try {
        setLoading(true);
        const student = await fetchWithAuth(`/students/${id}`) as StudentData;
        if (student) {
          setForm({
            name: student.name || '',
            age: student.age !== null && student.age !== undefined ? String(student.age) : '',
            rating: student.rating !== null && student.rating !== undefined ? String(student.rating) : '800',
            level: student.level || 'Beginner',
            parent_name: student.parent_name || '',
            phone: student.phone || '',
            email: student.email || '',
            lichess_username: student.lichess_username || '',
            fide_id: student.fide_id || '',
          });
        }
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load student details', 'error');
        navigate('/students');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      loadStudent();
    }
  }, [id, navigate, toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast('Name is required', 'error');
      return;
    }
    if (!form.phone.trim()) {
      toast('Parent contact phone number is required', 'error');
      return;
    }

    const phoneRegex = /^\+?[\d\s\-().]{7,20}$/;
    if (!phoneRegex.test(form.phone)) {
      toast('Invalid parent phone format', 'error');
      return;
    }

    setSaving(true);
    try {
      await fetchWithAuth(`/students/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: form.name.trim(),
          age: form.age ? parseInt(form.age, 10) : null,
          rating: form.rating ? parseInt(form.rating, 10) : 800,
          level: form.level,
          parent_name: form.parent_name.trim() || 'Parent',
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          lichess_username: form.lichess_username.trim() || null,
          fide_id: form.fide_id.trim() || null,
        }),
      });
      toast('Student profile updated successfully!', 'success');
      navigate(`/students/${id}`);
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-20 text-center flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold text-sm tracking-tight">Loading student details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700 font-sans">
      {/* Header back link */}
      <motion.button
        whileHover={{ x: -3 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate(`/students/${id}`)}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
      >
        <ChevronLeft size={16} /> Back to Profile
      </motion.button>

      {/* Main Container */}
      <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 sm:p-10 shadow-xl shadow-slate-200/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="relative mb-8">
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Edit Student Profile</h1>
          <p className="text-xs font-semibold text-slate-400 mt-1">Update details and external IDs for {form.name}</p>
        </div>

        <form onSubmit={handleSave} className="space-y-8 relative">
          {/* Section 1: Basic Info */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Basic Info</h3>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Student Name *</label>
              <input 
                type="text" 
                value={form.name} 
                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Age</label>
                <input 
                  type="number" 
                  value={form.age} 
                  onChange={e => setForm(prev => ({ ...prev, age: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Rating</label>
                <input 
                  type="number" 
                  value={form.rating} 
                  onChange={e => setForm(prev => ({ ...prev, rating: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Level</label>
              <select 
                value={form.level} 
                onChange={e => setForm(prev => ({ ...prev, level: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all"
              >
                {['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 2: Contact Details */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Contact Details</h3>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Parent Name</label>
              <input 
                type="text" 
                value={form.parent_name} 
                onChange={e => setForm(prev => ({ ...prev, parent_name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Phone *</label>
                <input 
                  type="text" 
                  value={form.phone} 
                  onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email</label>
                <input 
                  type="email" 
                  value={form.email} 
                  onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
              </div>
            </div>
          </div>

          {/* Section 3: Chess IDs */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Chess IDs</h3>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Lichess Username</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={form.lichess_username} 
                  onChange={e => setForm(prev => ({ ...prev, lichess_username: e.target.value }))}
                  placeholder="e.g. magnuscarlsen"
                  className="flex-1 px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
                {form.lichess_username.trim() && (
                  <a 
                    href={`https://lichess.org/@/${form.lichess_username.trim()}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 bg-slate-900 text-white rounded-2xl flex items-center justify-center hover:bg-slate-800 transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Open Lichess Profile"
                  >
                    <ExternalLink size={16} />
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">FIDE ID</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={form.fide_id} 
                  onChange={e => setForm(prev => ({ ...prev, fide_id: e.target.value }))}
                  placeholder="e.g. 1503014"
                  className="flex-1 px-5 py-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all" 
                />
                {form.fide_id.trim() && (
                  <a 
                    href={`https://ratings.fide.com/profile/${form.fide_id.trim()}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 bg-slate-900 text-white rounded-2xl flex items-center justify-center hover:bg-slate-800 transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Open FIDE Profile"
                  >
                    <ExternalLink size={16} />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-4 pt-4 border-t border-slate-100">
            <motion.button 
              type="button"
              whileHover={{ scale: 1.01 }} 
              whileTap={{ scale: 0.99 }} 
              onClick={() => navigate(`/students/${id}`)} 
              className="flex-1 py-4 bg-slate-50 border border-slate-200 text-slate-500 rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-slate-100 transition-all cursor-pointer text-center"
            >
              Cancel
            </motion.button>
            <motion.button 
              type="submit"
              whileHover={{ scale: 1.01 }} 
              whileTap={{ scale: 0.99 }} 
              disabled={saving} 
              className="flex-1 py-4 bg-purple-600 text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-lg shadow-purple-600/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer text-center"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditStudentPage;
