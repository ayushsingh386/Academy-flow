import React, { useState, useEffect } from 'react';
import { X, Users, Box, Loader2, User, Clock, Star } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface CoachStatsModalProps {
  coach: { id: string; name: string };
  onClose: () => void;
}

const CoachStatsModal: React.FC<CoachStatsModalProps> = ({ coach, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{ students: any[]; batches: any[] }>({ students: [], batches: [] });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await fetchWithAuth(`/coaches/${coach.id}/stats`);
        setStats(data);
      } catch (err) {
        console.error('Failed to load coach stats', err);
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, [coach.id]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{coach.name}'s Stats</h2>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Allotted Students & Batches</p>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl text-slate-400 hover:text-slate-900 transition-all shadow-sm border border-transparent hover:border-slate-100">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 max-h-[70vh] overflow-y-auto space-y-8 custom-scrollbar" data-lenis-prevent>
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4">
              <Loader2 className="animate-spin text-blue-600" size={40} />
              <p className="text-sm font-bold text-slate-400">Loading details...</p>
            </div>
          ) : (
            <>
              {/* Batches Section */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Box size={18} className="text-blue-600" />
                  <h3 className="text-lg font-bold text-slate-900">Allotted Batches ({stats.batches.length})</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {stats.batches.length > 0 ? stats.batches.map(batch => (
                    <div key={batch.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="font-bold text-slate-900">{batch.name}</p>
                      <div className="flex items-center gap-3 mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <span className="flex items-center gap-1"><Clock size={10} /> {batch.time_slot}</span>
                        <span className="flex items-center gap-1"><Star size={10} /> {batch.level}</span>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-slate-400 italic">No batches allotted yet.</p>
                  )}
                </div>
              </section>

              {/* Students Section */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Users size={18} className="text-emerald-600" />
                  <h3 className="text-lg font-bold text-slate-900">Allotted Students ({stats.students.length})</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {stats.students.length > 0 ? stats.students.map(student => (
                    <div key={student.id} className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                        <User size={18} />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{student.full_name}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{student.level}</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-slate-400 italic">No students allotted yet.</p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default CoachStatsModal;
