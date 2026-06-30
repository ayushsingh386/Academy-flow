import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, ExternalLink } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Student {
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

interface EditStudentModalProps {
  student: Student | null;
  onClose: () => void;
  onSuccess: () => void;
}

const EditStudentModal: React.FC<EditStudentModalProps> = ({ student, onClose, onSuccess }) => {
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
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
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
  }, [student]);

  if (!student) return null;

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast('Name is required', 'error');
      return;
    }
    if (!form.phone.trim()) {
      toast('Parent contact phone number is required', 'error');
      return;
    }
    
    // Simple phone regex check
    const phoneRegex = /^\+?[\d\s\-().]{7,20}$/;
    if (!phoneRegex.test(form.phone)) {
      toast('Invalid parent phone format', 'error');
      return;
    }

    setSaving(true);
    try {
      await fetchWithAuth(`/students/${student.id}`, {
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
      onSuccess();
      onClose();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'An unknown error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300" 
      onClick={onClose}
      data-lenis-prevent
    >
      <div 
        className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-300 overflow-hidden border border-slate-100" 
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-8 py-6 bg-slate-900 flex justify-between items-center text-white shrink-0">
          <div>
            <h3 className="text-lg font-extrabold uppercase tracking-wider">Edit Student</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">Profile Information</p>
          </div>
          <motion.button 
            whileHover={{ scale: 1.1 }} 
            whileTap={{ scale: 0.9 }} 
            onClick={onClose} 
            className="p-2 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X size={20} />
          </motion.button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-8 space-y-5 bg-white custom-scrollbar">
          {/* Section 1: Basic Info */}
          <div className="space-y-4">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1.5">Basic Info</h4>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Student Name *</label>
              <input 
                type="text" 
                value={form.name} 
                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Age</label>
                <input 
                  type="number" 
                  value={form.age} 
                  onChange={e => setForm(prev => ({ ...prev, age: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Rating</label>
                <input 
                  type="number" 
                  value={form.rating} 
                  onChange={e => setForm(prev => ({ ...prev, rating: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Level</label>
              <select 
                value={form.level} 
                onChange={e => setForm(prev => ({ ...prev, level: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all"
              >
                {['Beginner', 'Adv Beginner', 'Intermediate', 'Semi-Advance', 'Advance-A', 'Advance-B', 'Expert', 'Master'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Section 2: Contact Details */}
          <div className="space-y-4 pt-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1.5">Contact Details</h4>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Parent Name</label>
              <input 
                type="text" 
                value={form.parent_name} 
                onChange={e => setForm(prev => ({ ...prev, parent_name: e.target.value }))}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Phone *</label>
                <input 
                  type="text" 
                  value={form.phone} 
                  onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email</label>
                <input 
                  type="email" 
                  value={form.email} 
                  onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
                />
              </div>
            </div>
          </div>

          {/* Section 3: Chess IDs */}
          <div className="space-y-4 pt-2">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1.5">Chess IDs</h4>
            
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Lichess Username</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={form.lichess_username} 
                  onChange={e => setForm(prev => ({ ...prev, lichess_username: e.target.value }))}
                  placeholder="e.g. magnuscarlsen"
                  className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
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
                  className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-blue-50/50 transition-all" 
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
        </div>

        {/* Footer Actions */}
        <div className="px-8 py-6 bg-slate-50 border-t border-slate-100 flex gap-3 shrink-0">
          <motion.button 
            whileHover={{ scale: 1.01 }} 
            whileTap={{ scale: 0.99 }} 
            onClick={onClose} 
            className="flex-1 py-3.5 bg-white border border-slate-200 text-slate-500 rounded-2xl font-bold text-[11px] uppercase tracking-wider hover:bg-slate-100 transition-all cursor-pointer"
          >
            Cancel
          </motion.button>
          <motion.button 
            whileHover={{ scale: 1.01 }} 
            whileTap={{ scale: 0.99 }} 
            onClick={handleSave} 
            disabled={saving} 
            className="flex-1 py-3.5 bg-purple-600 text-white rounded-2xl font-bold text-[11px] uppercase tracking-wider shadow-lg shadow-purple-600/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </motion.button>
        </div>
      </div>
    </div>
  );
};

export default EditStudentModal;
