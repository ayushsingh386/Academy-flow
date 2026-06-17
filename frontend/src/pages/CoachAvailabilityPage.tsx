import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Calendar, Shield, Clock, Loader2, AlertCircle, ChevronLeft } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { cn } from '../lib/utils';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_SLOTS: { label: string; start: string; end: string }[] = [];
for (let h = 6; h <= 21; h++) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hLabel = h < 12 ? `${h}` : h === 12 ? '12' : `${h - 12}`;
  const ampm = h < 12 ? 'AM' : 'PM';
  TIME_SLOTS.push({ label: `${hLabel}:00 ${ampm}`, start: `${pad(h)}:00:00`, end: `${pad(h)}:30:00` });
  if (h !== 21) {
    TIME_SLOTS.push({ label: `${hLabel}:30 ${ampm}`, start: `${pad(h)}:30:00`, end: `${pad(h + 1)}:00:00` });
  }
}

const DAY_MAP: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};

const CoachAvailabilityPage: React.FC = () => {
  const { coachId: urlCoachId } = useParams<{ coachId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [grid, setGrid] = useState<Set<string>>(new Set());
  const [demoGrid, setDemoGrid] = useState<Set<string>>(new Set());
  const [classGrid, setClassGrid] = useState<Set<string>>(new Set());
  const [manualClassGrid, setManualClassGrid] = useState<Set<string>>(new Set());
  const [isFrozen, setIsFrozen] = useState(false);
  const [coachName, setCoachName] = useState('');
  const { toast } = useToast();

  const slotKey = (day: number, start: string) => `${day}_${start.slice(0, 5)}`;

  const loadData = useCallback(async () => {
    let coachId = urlCoachId || user?.id;
    const staffToken = localStorage.getItem('staff_token');
    
    if (!urlCoachId && staffToken) {
      try {
        const payload = JSON.parse(atob(staffToken.split('.')[1]));
        coachId = payload.id;
      } catch (e) {
        console.error('Failed to parse staff token', e);
      }
    }

    if (!coachId) return;

    setLoading(true);
    try {
      const [availData, demosData, batchesData, coachData] = await Promise.all([
        fetchWithAuth(`/coach-availability/${coachId}`).catch(() => []),
        fetchWithAuth(`/demos`).catch(() => []),
        fetchWithAuth(`/batches`).catch(() => []),
        fetchWithAuth(`/coaches/${coachId}`).catch(() => null)
      ]);
      
      if (coachData) {
        setIsFrozen(!!coachData.is_frozen);
        setCoachName(coachData.name || coachData.username || '');
      }
      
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
      (demosData || []).filter((d: any) => d.coach_id === coachId && d.status === 'SCHEDULED').forEach((d: any) => {
        const dt = new Date(d.demo_time);
        const pad = (n: number) => String(n).padStart(2, '0');
        const m = dt.getMinutes() >= 30 ? '30' : '00';
        dKeys.add(slotKey(dt.getDay(), `${pad(dt.getHours())}:${m}:00`));
      });
      setDemoGrid(dKeys);

      const cKeys = new Set<string>();
      (batchesData || []).filter((b: any) => b.coach_id === coachId && b.is_active).forEach((b: any) => {
        const lowerSlot = (b.time_slot || '').toLowerCase();
        let hours = 0, mins = '00';
        const match = lowerSlot.match(/(\d{1,2}):(\d{2})\s*(am|pm)/);
        if (match) {
          hours = parseInt(match[1], 10);
          if (match[3] === 'pm' && hours < 12) hours += 12;
          if (match[3] === 'am' && hours === 12) hours = 0;
          mins = parseInt(match[2], 10) >= 30 ? '30' : '00';
          const pad = (n: number) => String(n).padStart(2, '0');
          const timeKey = `${pad(hours)}:${mins}:00`;
          Object.keys(DAY_MAP).forEach(day => {
            if (lowerSlot.includes(day)) cKeys.add(slotKey(DAY_MAP[day], timeKey));
          });
        }
      });
      setClassGrid(cKeys);
    } catch (err: any) {
      toast(err.message || 'Failed to load availability details', 'error');
    } finally {
      setLoading(false);
    }
  }, [urlCoachId, user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      {urlCoachId && (
        <div>
          <button 
            onClick={() => navigate('/coaches')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer animate-in fade-in duration-200"
          >
            <ChevronLeft size={16} />
            Back to Coaches
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-4">
            <Calendar className="text-blue-600" size={36} />
            {urlCoachId && coachName ? `${coachName}'s Availability` : 'My Availability'}
          </h1>
          <p className="text-slate-500 font-medium mt-2 flex items-center gap-2">
            {urlCoachId && coachName 
              ? `Weekly schedule and assigned slots for ${coachName}` 
              : 'View your weekly schedule and assigned slots'}
          </p>
        </div>
        
        <div className={cn(
          "px-6 py-4 rounded-3xl border flex items-center gap-4 transition-all",
          isFrozen 
            ? "bg-amber-50 border-amber-200 text-amber-700 shadow-sm" 
            : "bg-emerald-50 border-emerald-200 text-emerald-700 shadow-sm"
        )}>
          {isFrozen ? (
            <>
              <div className="p-2 bg-white rounded-xl shadow-sm text-amber-600"><Shield size={20} /></div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest leading-none">Status</p>
                <p className="font-bold text-sm">Schedule Locked</p>
              </div>
            </>
          ) : (
            <>
              <div className="p-2 bg-white rounded-xl shadow-sm text-emerald-600"><Clock size={20} /></div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest leading-none">Status</p>
                <p className="font-bold text-sm">Open for Assignment</p>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-100 p-6 rounded-[2.5rem] flex items-start gap-4">
        <div className="p-3 bg-white rounded-2xl text-blue-600 shadow-sm border border-blue-100">
          <AlertCircle size={20} />
        </div>
        <div>
          <h3 className="text-lg font-bold text-blue-900">Read-Only Access</h3>
          <p className="text-blue-700/70 text-sm font-medium mt-1">
            This schedule is managed by the Academy Administration. If you need to make changes, please contact your manager or report an absence.
          </p>
          <button 
            onClick={() => window.location.href = 'mailto:admin@academy.com'}
            className="mt-4 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-blue-700 transition-all shadow-lg active:scale-95 cursor-pointer"
          >
            Contact Administrator
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
        <div className="p-8 border-b border-slate-50 flex flex-wrap gap-6 items-center bg-slate-50/30">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Available Slot</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-600" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Regular Class</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-amber-500" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Demo Session</span>
          </div>
        </div>

        <div className="p-8 overflow-x-auto custom-scrollbar">
          {loading ? (
            <div className="py-32 flex flex-col items-center justify-center gap-6">
              <Loader2 className="animate-spin text-blue-600" size={48} />
              <p className="text-slate-400 font-bold uppercase tracking-widest animate-pulse">Syncing Schedule...</p>
            </div>
          ) : (
            <table className="w-full border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-[11px] font-black text-slate-300 uppercase tracking-widest p-4 bg-slate-50/50 rounded-2xl">Time</th>
                  {DAYS.map(day => (
                    <th key={day} className="text-center text-[11px] font-black text-slate-400 uppercase tracking-widest p-4 bg-slate-50/50 rounded-2xl">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIME_SLOTS.map(ts => (
                  <tr key={ts.start} className="group">
                    <td className="p-3">
                      <div className="text-[11px] font-black text-slate-400 whitespace-nowrap bg-white border border-slate-100 px-3 py-2 rounded-xl group-hover:border-blue-200 transition-colors">
                        {ts.label}
                      </div>
                    </td>
                    {DAYS.map((_, dayIdx) => {
                      const key = slotKey(dayIdx, ts.start);
                      const isAvail = grid.has(key);
                      const isClass = classGrid.has(key) || manualClassGrid.has(key);
                      const isDemo = demoGrid.has(key);
                      
                      let cellStyle = 'bg-slate-50/50 border-slate-100/50 text-transparent';
                      let label = '';
                      
                      if (isDemo) {
                        cellStyle = 'bg-amber-500 border-amber-600 text-white shadow-lg shadow-amber-500/20';
                        label = 'DEMO';
                      } else if (isClass) {
                        cellStyle = 'bg-blue-600 border-blue-700 text-white shadow-lg shadow-blue-600/20';
                        label = 'CLASS';
                      } else if (isAvail) {
                        cellStyle = 'bg-emerald-500 border-emerald-600 text-white shadow-lg shadow-emerald-500/20';
                        label = 'AVAIL';
                      }

                      return (
                        <td key={dayIdx} className="p-0.5">
                          <div className={cn(
                            "w-full h-10 rounded-xl border text-[9px] font-black transition-all flex items-center justify-center cursor-default",
                            cellStyle
                          )}>
                            {label}
                          </div>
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
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default CoachAvailabilityPage;
