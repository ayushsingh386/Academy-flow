 
import React, { useState, useEffect, useCallback } from 'react';
import { X, Check, Loader2, Save, Clock } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Time slots: 6 AM to 9 PM in 30-min blocks
const TIME_SLOTS: { label: string; start: string; end: string }[] = [];
for (let h = 6; h <= 21; h++) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hLabel = h < 12 ? `${h}` : h === 12 ? '12' : `${h - 12}`;
  const ampm = h < 12 ? 'AM' : 'PM';
  
  TIME_SLOTS.push({
    label: `${hLabel}:00 ${ampm}`,
    start: `${pad(h)}:00:00`,
    end: `${pad(h)}:30:00`,
  });
  
  if (h !== 21) { // Stop at 9:00 PM, no 9:30 slot
    TIME_SLOTS.push({
      label: `${hLabel}:30 ${ampm}`,
      start: `${pad(h)}:30:00`,
      end: `${pad(h + 1)}:00:00`,
    });
  }
}

const DAY_MAP: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};

interface Slot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
  is_class: boolean;
}

interface Props {
  coachId: string;
  coachName: string;
  isOpen: boolean;
  onClose: () => void;
}

const CoachAvailabilityModal: React.FC<Props> = ({ coachId, coachName, isOpen, onClose }) => {
  const [grid, setGrid] = useState<Set<string>>(new Set()); // Available slots
  const [demoGrid, setDemoGrid] = useState<Set<string>>(new Set()); // Demo slots
  const [classGrid, setClassGrid] = useState<Set<string>>(new Set()); // Derived class slots (from batches)
  const [manualClassGrid, setManualClassGrid] = useState<Set<string>>(new Set()); // Manually set class slots
  const [isFrozen, setIsFrozen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { toast } = useToast();

  const slotKey = (day: number, start: string) => `${day}_${start.slice(0, 5)}`; // "1_06:30"

  const loadAvailability = useCallback(async () => {
    if (!coachId) return;
    setLoading(true);
    
    try {
      const [availData, demosData, batchesData, coachData] = await Promise.all([
        fetchWithAuth(`/coach-availability/${coachId}`).catch(() => []),
        fetchWithAuth(`/demos`).catch(() => []),
        fetchWithAuth(`/batches`).catch(() => []),
        fetchWithAuth(`/coaches/${coachId}`).catch(() => null)
      ]);
      
      if (coachData) setIsFrozen(!!coachData.is_frozen);
      
      const keys = new Set<string>();
      const mKeys = new Set<string>();
      (availData || []).forEach((s: any) => {
        const key = slotKey(s.day_of_week, s.start_time);
        if (s.is_available) keys.add(key);
        if (s.is_class) mKeys.add(key);
      });
      setGrid(keys);
      setManualClassGrid(mKeys);

      const dKeys = new Set<string>();
      (demosData || []).forEach((d: any) => {
        // Filter for this coach and avoid canceled ones
        const isThisCoach = String(d.coach_id) === String(coachId);
        const status = (d.status || 'SCHEDULED').toUpperCase();
        const isNotCanceled = status !== 'CANCELED';
        
        if (isThisCoach && isNotCanceled) {
          const dt = new Date(d.demo_time);
          const day = dt.getDay();
          const hour = dt.getHours();
          const mins = dt.getMinutes() >= 30 ? '30' : '00';
          const pad = (n: number) => String(n).padStart(2, '0');
          
          // Mark the starting 30-min slot
          dKeys.add(slotKey(day, `${pad(hour)}:${mins}:00`));
          
          // Mark the next 30-min slot as well (demos are usually 45-60 mins)
          const nextDt = new Date(dt.getTime() + 30 * 60000);
          const nextMins = nextDt.getMinutes() >= 30 ? '30' : '00';
          dKeys.add(slotKey(nextDt.getDay(), `${pad(nextDt.getHours())}:${nextMins}:00`));
        }
      });
      setDemoGrid(dKeys);

      const cKeys = new Set<string>();
      (batchesData || []).filter((b: any) => b.coach_id === coachId && b.is_active).forEach((b: any) => {
        // Simple parse of "Mon/Wed 5:00 PM"
        const days = DAY_MAP;
        const lowerSlot = (b.time_slot || '').toLowerCase();
        
        let hours = 0, mins = '00';
        const match = lowerSlot.match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
        if (match) {
          hours = parseInt(match[1], 10);
          if (match[3] === 'pm' && hours < 12) hours += 12;
          if (match[3] === 'am' && hours === 12) hours = 0;
          mins = parseInt(match[2], 10) >= 30 ? '30' : '00';
        }
        
        if (match) {
          const pad = (n: number) => String(n).padStart(2, '0');
          const timeKey = `${pad(hours)}:${mins}:00`;
          Object.keys(days).forEach(day => {
            if (lowerSlot.includes(day)) {
              cKeys.add(slotKey(days[day], timeKey));
            }
          });
        }
      });
      setClassGrid(cKeys);
      
    } catch (err: any) {
      toast(err.message || 'Failed to load schedule', 'error');
    } finally {
      setLoading(false);
    }
  }, [coachId]);

  useEffect(() => {
    if (isOpen) loadAvailability();
  }, [isOpen, loadAvailability]);

  const toggleSlot = (day: number, start: string) => {
    if (isFrozen) return;
    const key = slotKey(day, start);
    setGrid(prev => {
      const next = new Set(prev);
      const nextManual = new Set(manualClassGrid);
      
      if (next.has(key)) {
        // Available -> Class
        next.delete(key);
        nextManual.add(key);
      } else if (nextManual.has(key)) {
        // Class -> Unavailable
        nextManual.delete(key);
      } else {
        // Unavailable -> Available
        next.add(key);
      }
      
      setManualClassGrid(nextManual);
      return next;
    });
    setSaved(false);
  };

  const toggleDay = (day: number) => {
    if (isFrozen) return;
    const dayKeys = TIME_SLOTS.map(ts => slotKey(day, ts.start));
    const allAvailable = dayKeys.every(k => grid.has(k));
    
    setGrid(prev => {
      const next = new Set(prev);
      const nextManual = new Set(manualClassGrid);
      dayKeys.forEach(k => {
        if (allAvailable) {
          next.delete(k);
          nextManual.delete(k);
        } else {
          next.add(k);
          nextManual.delete(k);
        }
      });
      setManualClassGrid(nextManual);
      return next;
    });
    setSaved(false);
  };

  const handleSave = async () => {
    if (isFrozen) return;
    setSaving(true);
    
    try {
      const slots: Slot[] = [];
      TIME_SLOTS.forEach(ts => {
        DAYS.forEach((_, day) => {
          const key = slotKey(day, ts.start);
          const isAvailable = grid.has(key);
          const isClass = manualClassGrid.has(key);
          
          if (isAvailable || isClass) {
            slots.push({ 
              day_of_week: day, 
              start_time: ts.start, 
              end_time: ts.end, 
              is_available: isAvailable,
              is_class: isClass
            });
          }
        });
      });

      await fetchWithAuth(`/coach-availability/${coachId}`, {
        method: 'PUT',
        body: JSON.stringify({ slots }),
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      toast(err.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleFreeze = async () => {
    try {
      setSaving(true);
      const nextFrozen = !isFrozen;
      await fetchWithAuth(`/coaches/${coachId}`, {
        method: 'PUT',
        body: JSON.stringify({ is_frozen: nextFrozen })
      });
      setIsFrozen(nextFrozen);
      toast(`Availability ${nextFrozen ? 'frozen' : 'unfrozen'} successfully`, 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const totalSlots = grid.size + manualClassGrid.size;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Manage Schedule</h2>
            <p className="text-sm text-slate-500 font-medium mt-0.5">
              <Clock size={13} className="inline mr-1 text-blue-500" />
              Coach <strong>{coachName}</strong> — {totalSlots} slot{totalSlots !== 1 ? 's' : ''} selected
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleFreeze}
              disabled={loading || saving}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95 ${
                isFrozen 
                  ? 'bg-amber-100 text-amber-700 hover:bg-amber-200 border border-amber-200' 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              {isFrozen ? (
                <><span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span> Unfreeze Sheet</>
              ) : (
                <>Freeze Sheet</>
              )}
            </button>
            <button
              onClick={handleSave}
              disabled={loading || saving || isFrozen}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl font-bold text-xs transition-all active:scale-95 disabled:opacity-50 ${
                saved 
                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' 
                  : 'bg-slate-900 text-white hover:bg-slate-700 shadow-lg'
              }`}
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : saved ? <Check size={15} /> : <Save size={15} />}
              {saving ? 'Saving...' : saved ? 'Saved!' : 'Save'}
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-700 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="px-8 pt-4 flex items-center gap-4 text-xs text-slate-500 flex-wrap">
          <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-md bg-emerald-500 shadow-sm border border-emerald-600"></span> Available</span>
          <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-md bg-red-500 shadow-sm border border-red-600"></span> Unavailable</span>
          <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-md bg-blue-500 shadow-sm border border-blue-600"></span> Class</span>
          <span className="flex items-center gap-1.5"><span className="w-4 h-4 rounded-md bg-yellow-400 shadow-sm border border-yellow-500"></span> Demo</span>
          <span className="ml-auto italic">Click a slot to toggle availability</span>
        </div>

        {/* Grid */}
        <div className="overflow-auto flex-1 px-8 pb-8 pt-4 custom-scrollbar" data-lenis-prevent>
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 size={32} className="animate-spin" />
            </div>
          ) : (
            <table className="w-full border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2 w-16">Time</th>
                  {DAYS.map((day, dayIdx) => {
                    const dayKeys = TIME_SLOTS.map(ts => slotKey(dayIdx, ts.start));
                    const allAvailable = dayKeys.every(k => grid.has(k));
                    const someOn = dayKeys.some(k => grid.has(k));
                    return (
                      <th key={day} className="text-center pb-2">
                        <button
                          onClick={() => toggleDay(dayIdx)}
                          disabled={isFrozen}
                          className={`w-full px-2 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                            allAvailable ? 'bg-emerald-100 text-emerald-700' :
                            someOn ? 'bg-emerald-50 text-emerald-500' :
                            'bg-slate-50 text-slate-500 hover:bg-slate-100'
                          } ${isFrozen ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {day}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {TIME_SLOTS.map(ts => (
                  <tr key={ts.start}>
                    <td className="text-[10px] font-bold text-slate-400 pr-2 whitespace-nowrap">{ts.label}</td>
                    {DAYS.map((_, dayIdx) => {
                      const key = slotKey(dayIdx, ts.start);
                      const isAvailable = grid.has(key);
                      const isDemo = demoGrid.has(key);
                      const isClass = classGrid.has(key) || manualClassGrid.has(key);
                      const isBatchClass = classGrid.has(key);
 
                      let bgColor = 'bg-red-50 hover:bg-red-100 border-red-200 text-red-300';
                      if (isDemo) bgColor = 'bg-yellow-400 hover:bg-yellow-500 border-yellow-500 shadow-sm shadow-yellow-200 text-white';
                      else if (isClass) bgColor = isBatchClass 
                        ? 'bg-blue-500 hover:bg-blue-600 border-blue-600 shadow-sm shadow-blue-200 text-white'
                        : 'bg-blue-400 hover:bg-blue-500 border-blue-500 shadow-sm shadow-blue-100 text-white';
                      else if (isAvailable) bgColor = 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 shadow-sm shadow-emerald-200 text-white';

                      return (
                        <td key={dayIdx} className="text-center">
                          <button
                            key={key}
                            disabled={isFrozen}
                            onClick={() => toggleSlot(dayIdx, ts.start)}
                            className={`w-full h-8 rounded-lg border text-[10px] font-bold transition-all ${bgColor} ${isFrozen ? 'opacity-70 cursor-not-allowed grayscale-[0.2]' : ''}`}
                          >
                            {(isDemo || isClass || isAvailable) ? '✓' : '✗'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}</style>
    </div>
  );
};

export default CoachAvailabilityModal;
