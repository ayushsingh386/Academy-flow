import React from 'react';
import { XCircle, Monitor, MapPin } from 'lucide-react';
import { cn } from '../lib/utils';

interface Coach { id: string; name: string; email?: string; }
interface Batch {
  id: string; name: string; level: string; time_slot: string;
  capacity: number; coach_id: string; is_active: boolean; coaches?: Coach;
  mode: 'ONLINE' | 'OFFLINE'; is_trial: boolean;
  days: string[];
  student_count?: number;
}

interface CreateBatchModalProps {
  isOpen: boolean; onClose: () => void;
  newBatch: { name: string; level: string; time_slot: string; capacity: number; coach_id: string; mode: string; is_trial: boolean; days: string[] };
  setNewBatch: React.Dispatch<React.SetStateAction<{ name: string; level: string; time_slot: string; capacity: number; coach_id: string; mode: string; is_trial: boolean; days: string[] }>>;
  coaches: { id: string; name: string }[];
  onSubmit: () => void;
  isPage?: boolean;
}

export const CreateBatchModal: React.FC<CreateBatchModalProps> = ({
  isOpen, onClose, newBatch, setNewBatch, coaches, onSubmit, isPage
}) => {
  if (!isOpen && !isPage) return null;

  const containerClass = isPage
    ? "relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm flex flex-col border border-slate-200 overflow-hidden mx-auto my-4 animate-in fade-in duration-300"
    : "bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200";

  const contentMarkup = (
    <div className={containerClass}>
      <div className="px-8 py-6 bg-slate-900 flex justify-between items-center text-white">
        <div>
          <h3 className="text-lg font-bold tracking-tight uppercase italic">Create New Batch</h3>
          <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-0.5">Batch Details</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
      </div>
      <div className={cn("p-8 space-y-6", !isPage && "overflow-y-auto max-h-[75vh]")} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Name *</label>
          <input type="text" value={newBatch.name}
            onChange={e => setNewBatch(prev => ({ ...prev, name: e.target.value }))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all text-slate-900"
            placeholder="e.g. MON-WED ELITE BEGINNERS" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Student Level</label>
            <select value={newBatch.level} onChange={e => setNewBatch(prev => ({ ...prev, level: e.target.value }))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all appearance-none text-slate-900">
              <option>Beginner</option>
              <option>Adv Beginner</option>
              <option>Intermediate</option>
              <option>Semi-Advance</option>
              <option>Advance-A</option>
              <option>Advance-B</option>
              <option>Expert</option>
              <option>Master</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Maximum Students</label>
            <input type="number" value={newBatch.capacity}
              onChange={e => setNewBatch(prev => ({ ...prev, capacity: parseInt(e.target.value) || 10 }))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Online or Offline</label>
            <div className="grid grid-cols-2 gap-3">
              <button 
                type="button"
                onClick={() => setNewBatch(prev => ({ ...prev, mode: 'ONLINE' }))}
                className={cn(
                  "py-4 rounded-2xl border-2 font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all",
                  newBatch.mode === 'ONLINE' ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                )}
              >
                <Monitor size={16} /> Online
              </button>
              <button 
                type="button"
                onClick={() => setNewBatch(prev => ({ ...prev, mode: 'OFFLINE' }))}
                className={cn(
                  "py-4 rounded-2xl border-2 font-bold text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all",
                  newBatch.mode === 'OFFLINE' ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                )}
              >
                <MapPin size={16} /> Offline
              </button>
            </div>
          </div>
        </div>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Timing</label>
          <input type="text" value={newBatch.time_slot}
            onChange={e => setNewBatch(prev => ({ ...prev, time_slot: e.target.value }))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900"
            placeholder="e.g. 17:00 - 18:00 IST" />
        </div>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3 block">Days of Week</label>
          <div className="flex flex-wrap gap-2">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
              const isActive = newBatch.days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setNewBatch(prev => ({
                      ...prev,
                      days: isActive ? prev.days.filter(d => d !== day) : [...prev.days, day]
                    }));
                  }}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-bold border transition-all uppercase tracking-tight",
                    isActive ? "bg-slate-900 border-slate-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400 hover:border-blue-400"
                  )}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Select Coach</label>
          <select value={newBatch.coach_id} onChange={e => setNewBatch(prev => ({ ...prev, coach_id: e.target.value }))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900">
            <option value="">No Coach Assigned</option>
            {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button type="button" onClick={onSubmit}
          className="w-full py-5 bg-blue-600 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 mt-4">
          Create Batch
        </button>
      </div>
    </div>
  );

  if (isPage) return contentMarkup;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      {contentMarkup}
    </div>
  );
};

interface EditBatchModalProps {
  isOpen: boolean; onClose: () => void;
  batch: Batch; setBatch: React.Dispatch<React.SetStateAction<Batch | null>>;
  coaches: Coach[]; onSubmit: () => void;
  isPage?: boolean;
}

export const EditBatchModal: React.FC<EditBatchModalProps> = ({
  isOpen, onClose, batch, setBatch, coaches, onSubmit, isPage
}) => {
  if ((!isOpen || !batch) && !isPage) return null;
  if (!batch) return null;

  const containerClass = isPage
    ? "relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm flex flex-col border border-slate-200 overflow-hidden mx-auto my-4 animate-in fade-in duration-300"
    : "bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200";

  const contentMarkup = (
    <div className={containerClass}>
      <div className="px-10 py-7 bg-slate-900 flex justify-between items-center text-white">
        <div>
          <h3 className="text-lg font-bold tracking-tight uppercase italic">Edit Batch Details</h3>
          <p className="text-[10px] text-slate-400 font-bold tracking-[0.3em] uppercase mt-1">{batch.name}</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors"><XCircle size={22} /></button>
      </div>
      <div className={cn("p-8 space-y-6", !isPage && "overflow-y-auto max-h-[75vh]")} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Name</label>
          <input type="text" value={batch.name}
            onChange={e => setBatch((prev) => (prev ? { ...prev, name: e.target.value } : null))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all text-slate-900" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Student Level</label>
            <select value={batch.level} onChange={e => setBatch((prev) => (prev ? { ...prev, level: e.target.value } : null))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all appearance-none text-slate-900">
              <option>Beginner</option>
              <option>Adv Beginner</option>
              <option>Intermediate</option>
              <option>Semi-Advance</option>
              <option>Advance-A</option>
              <option>Advance-B</option>
              <option>Expert</option>
              <option>Master</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Maximum Students</label>
            <input type="number" value={batch.capacity}
              onChange={e => setBatch((prev) => (prev ? { ...prev, capacity: parseInt(e.target.value) || 10 } : null))}
              className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900" />
          </div>
        </div>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Batch Timing</label>
          <input type="text" value={batch.time_slot}
            onChange={e => setBatch((prev) => (prev ? { ...prev, time_slot: e.target.value } : null))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900" />
        </div>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3 block">Days of Week</label>
          <div className="flex flex-wrap gap-2">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
              const isActive = (batch.days || []).includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setBatch((prev) => (prev ? {
                      ...prev,
                      days: isActive ? (prev.days || []).filter((d: string) => d !== day) : [...(prev.days || []), day]
                    } : null));
                  }}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-bold border transition-all uppercase",
                    isActive ? "bg-slate-900 border-slate-900 text-white shadow-lg" : "bg-white border-slate-100 text-slate-400 hover:border-blue-400"
                  )}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2 block">Assigned Coach</label>
          <select value={batch.coach_id} onChange={e => setBatch((prev) => (prev ? { ...prev, coach_id: e.target.value } : null))}
            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 text-sm font-bold outline-none focus:bg-white transition-all text-slate-900">
            <option value="">Not Assigned</option>
            {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button type="button" onClick={onSubmit}
          className="w-full py-5 bg-slate-900 text-white font-bold text-xs uppercase tracking-[0.25em] rounded-[1.5rem] shadow-2xl shadow-slate-900/10 hover:bg-black transition-all active:scale-95 mt-4">
          Save Changes
        </button>
      </div>
    </div>
  );

  if (isPage) return contentMarkup;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      {contentMarkup}
    </div>
  );
};
