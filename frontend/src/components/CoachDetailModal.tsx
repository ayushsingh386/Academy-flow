import React, { useState, useEffect, useCallback } from 'react';
import { X, Users, Calendar, Shield, Clock, Mail, Phone, Award, Star, Loader2, Save, CalendarOff, Box, User } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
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

interface CoachDetailModalProps {
  coach: any;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
  isPage?: boolean;
}

const CoachDetailModal: React.FC<CoachDetailModalProps> = ({ coach, isOpen, onClose, onUpdate, isPage }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'availability' | 'assignments' | 'absence'>('overview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<{ students: any[]; batches: any[] }>({ students: [], batches: [] });
  const [grid, setGrid] = useState<Set<string>>(new Set());
  const [demoGrid, setDemoGrid] = useState<Set<string>>(new Set());
  const [classGrid, setClassGrid] = useState<Set<string>>(new Set());
  const [manualClassGrid, setManualClassGrid] = useState<Set<string>>(new Set());
  const [isFrozen, setIsFrozen] = useState(false);
  const { toast } = useToast();

  const slotKey = (day: number, start: string) => `${day}_${start.slice(0, 5)}`;

  const loadData = useCallback(async () => {
    if (!coach?.id) return;
    setLoading(true);
    try {
      if (activeTab === 'assignments' || activeTab === 'overview') {
        const statsData = await fetchWithAuth(`/coaches/${coach.id}/stats`);
        setStats(statsData);
      }
      if (activeTab === 'availability') {
        const [availData, demosData, batchesData, coachData] = await Promise.all([
          fetchWithAuth(`/coach-availability/${coach.id}`).catch(() => []),
          fetchWithAuth(`/demos`).catch(() => []),
          fetchWithAuth(`/batches`).catch(() => []),
          fetchWithAuth(`/coaches/${coach.id}`).catch(() => null)
        ]);
        
        if (coachData) setIsFrozen(!!coachData.is_frozen);
        
        const parseTimeToMinutes = (timeStr: string): number => {
          if (!timeStr) return 0;
          const parts = timeStr.split(':');
          const h = parseInt(parts[0], 10) || 0;
          const m = parseInt(parts[1], 10) || 0;
          return h * 60 + m;
        };

        const keys = new Set<string>();
        const mKeys = new Set<string>();
        (availData || []).forEach((s: any) => {
          const startMin = parseTimeToMinutes(s.start_time);
          const endMin = parseTimeToMinutes(s.end_time);
          if (endMin - startMin <= 30) {
            const key = slotKey(s.day_of_week, s.start_time);
            if (s.is_available) keys.add(key);
            if (s.is_class) mKeys.add(key);
          } else {
            for (let m = startMin; m < endMin; m += 30) {
              const hh = Math.floor(m / 60);
              const mm = m % 60;
              const slotStartStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
              const key = slotKey(s.day_of_week, slotStartStr);
              if (s.is_available) keys.add(key);
              if (s.is_class) mKeys.add(key);
            }
          }
        });
        setGrid(keys);
        setManualClassGrid(mKeys);

        const dKeys = new Set<string>();
        (demosData || []).filter((d: any) => d.coach_id === coach.id && ['SCHEDULED', 'COMPLETED'].includes(d.status)).forEach((d: any) => {
          const dt = new Date(d.demo_time);
          const pad = (n: number) => String(n).padStart(2, '0');
          const m = dt.getMinutes() >= 30 ? '30' : '00';
          dKeys.add(slotKey(dt.getDay(), `${pad(dt.getHours())}:${m}:00`));
        });
        setDemoGrid(dKeys);

        const cKeys = new Set<string>();
        (batchesData || []).filter((b: any) => b.coach_id === coach.id && b.is_active).forEach((b: any) => {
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
      }
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [coach?.id, activeTab, toast]);

  useEffect(() => {
    if (isOpen) loadData();
  }, [isOpen, loadData]);

  const handleSaveAvailability = async () => {
    if (isFrozen) return;
    setSaving(true);
    try {
      const slots: any[] = [];
      TIME_SLOTS.forEach(ts => {
        DAYS.forEach((_, day) => {
          const key = slotKey(day, ts.start);
          const isAvailable = grid.has(key);
          const isClass = manualClassGrid.has(key);
          if (isAvailable || isClass) {
            slots.push({ day_of_week: day, start_time: ts.start, end_time: ts.end, is_available: isAvailable, is_class: isClass });
          }
        });
      });
      await fetchWithAuth(`/coach-availability/${coach.id}`, { method: 'PUT', body: JSON.stringify({ slots }) });
      
      if (slots.some(s => s.is_available) && (!coach.availability_status || ['Offline', 'On Break'].includes(coach.availability_status))) {
        await fetchWithAuth(`/coaches/${coach.id}`, {
          method: 'PUT',
          body: JSON.stringify({ availability_status: 'Available' })
        });
      }

      toast('Availability saved and status updated', 'success');
      onUpdate();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAbsence = async (reason: string, startDate: string, durationDays: number) => {
    try {
      setSaving(true);
      const start = new Date(startDate);
      for (let i = 0; i < durationDays; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const absence_date = d.toISOString().split('T')[0];
        
        await fetchWithAuth('/coach-absences', {
          method: 'POST',
          body: JSON.stringify({ coach_id: coach.id, reason, absence_date })
        });
      }
      toast('Absence recorded successfully', 'success');
      onUpdate();
      setActiveTab('overview');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFreeze = async () => {
    try {
      setSaving(true);
      const nextFrozen = !isFrozen;
      await fetchWithAuth(`/coaches/${coach.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_frozen: nextFrozen })
      });
      setIsFrozen(nextFrozen);
      toast(nextFrozen ? 'Availability Locked' : 'Availability Unlocked', 'success');
      onUpdate();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !coach) return null;

  const containerClass = isPage
    ? "bg-white w-full max-w-5xl rounded-[2.5rem] shadow-sm overflow-hidden flex flex-col border border-slate-200 mx-auto my-4"
    : "bg-white w-full max-w-5xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[90vh] border border-slate-100 animate-in zoom-in-95 duration-500";

  const formMarkup = (
    <div className={containerClass}>
      <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-3xl bg-blue-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-blue-500/20">
            {coach.name?.charAt(0) || '?'}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-semibold text-slate-900 leading-tight">{coach.name}</h2>
              <select 
                className={cn(
                  "px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border transition-all cursor-pointer outline-none",
                  coach.availability_status === 'Available' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                  coach.availability_status === 'Demo' ? "bg-amber-50 text-amber-600 border-amber-100" :
                  coach.availability_status === 'Class' ? "bg-blue-50 text-blue-600 border-blue-100" :
                  "bg-rose-50 text-rose-600 border-rose-100"
                )}
                value={coach.availability_status || 'Available'}
                onChange={async (e) => {
                  const newStatus = e.target.value;
                  try {
                    await fetchWithAuth(`/coaches/${coach.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ availability_status: newStatus })
                    });
                    toast(`Status updated to ${newStatus}`, 'success');
                    onUpdate();
                  } catch (err: any) {
                    toast(err.message, 'error');
                  }
                }}
              >
                <option value="Available">Available</option>
                <option value="Demo">In Demo</option>
                <option value="Class">In Class</option>
                <option value="On Break">On Break</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 italic">Coach Profile & Controls</p>
          </div>
        </div>
        <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl text-slate-400 hover:text-slate-900 transition-all shadow-sm border border-transparent hover:border-slate-100">
          <X size={20} />
        </button>
      </div>

      <div className="flex border-b border-slate-100 px-8 bg-white shrink-0 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: Shield, color: 'text-blue-600' },
          { id: 'availability', label: 'Availability', icon: Calendar, color: 'text-emerald-600' },
          { id: 'assignments', label: 'Assignments', icon: Users, color: 'text-indigo-600' },
          { id: 'absence', label: 'Report Absence', icon: CalendarOff, color: 'text-orange-600' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex items-center gap-2 px-6 py-5 text-[10px] font-semibold uppercase tracking-widest transition-all border-b-4",
              activeTab === tab.id 
                ? `${tab.color} border-current` 
                : "text-slate-400 border-transparent hover:text-slate-600"
            )}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-8 custom-scrollbar" {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
        {loading && activeTab !== 'availability' ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4">
            <Loader2 className="animate-spin text-blue-600" size={40} />
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Synchronizing Data...</p>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <section className="bg-slate-50 p-8 rounded-[2rem] border border-slate-100">
                    <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-3">
                      <Award size={20} className="text-blue-600" /> Professional Details
                    </h3>
                    <div className="grid grid-cols-1 gap-4">
                      <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Experience</span>
                        <span className="font-bold text-slate-900">{coach.experience_years || 0} Years</span>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Specialization</span>
                        <span className="font-bold text-slate-900">{coach.specialization || 'General Chess'}</span>
                      </div>
                      <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sessions Taken</span>
                        <span className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold text-xs">{coach.completed_sessions || 0}</span>
                      </div>
                    </div>
                  </section>

                  <section className="p-8 rounded-[2rem] border border-slate-100 bg-white">
                    <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-3">
                      <Phone size={20} className="text-emerald-600" /> Contact Information
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center gap-4 p-4 hover:bg-slate-50 rounded-2xl transition-colors cursor-pointer border border-transparent hover:border-slate-100">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400"><Mail size={18} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email Address</p>
                          <p className="font-bold text-slate-900">{coach.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 p-4 hover:bg-slate-50 rounded-2xl transition-colors cursor-pointer border border-transparent hover:border-slate-100">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400"><Phone size={18} /></div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Phone Number</p>
                          <p className="font-bold text-slate-900">{coach.phone}</p>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>

                <div className="space-y-6">
                  <section className="bg-gradient-to-br from-slate-900 to-slate-800 p-8 rounded-[2rem] text-white shadow-xl shadow-slate-200">
                     <h3 className="text-lg font-bold mb-6 flex items-center gap-3">
                      <Clock size={20} className="text-blue-400" /> Current Workload
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-5 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/10">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Batches</p>
                        <p className="text-3xl font-bold mt-1">{stats.batches.length}</p>
                      </div>
                      <div className="p-5 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/10">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Students</p>
                        <p className="text-3xl font-bold mt-1">{stats.students.length}</p>
                      </div>
                    </div>
                  </section>
                  
                  <div className="p-8 bg-emerald-50 rounded-[2rem] border border-emerald-100">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-bold text-emerald-900 uppercase tracking-widest">Availability Status</h4>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border",
                        coach.availability_status === 'Available' ? "bg-emerald-500 text-white border-emerald-600" :
                        coach.availability_status === 'Demo' ? "bg-amber-500 text-white border-amber-600" :
                        coach.availability_status === 'Class' ? "bg-blue-600 text-white border-blue-600" :
                        "bg-rose-500 text-white border-rose-600"
                      )}>
                        {coach.availability_status || 'Available'}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-700 font-medium leading-relaxed">
                      Coach is currently marked as <strong>{coach.availability_status || 'Available'}</strong> for new student demos and batch assignments.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'availability' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center bg-slate-50 p-6 rounded-3xl border border-slate-100">
                  <div className="flex flex-col gap-2">
                    <h3 className="text-lg font-bold text-slate-900">Weekly Availability Sheet</h3>
                    <div className="flex flex-wrap gap-4">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Available</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Class</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Demo</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleToggleFreeze}
                      disabled={saving}
                      className={cn(
                        "px-4 py-3 rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all flex items-center gap-2 border",
                        isFrozen 
                          ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100" 
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      )}
                    >
                      {isFrozen ? <Shield size={14} className="text-amber-600" /> : <Shield size={14} className="text-slate-400" />}
                      {isFrozen ? 'Unfreeze Sheet' : 'Freeze Sheet'}
                    </button>
                    <button 
                      onClick={handleSaveAvailability}
                      disabled={saving || isFrozen}
                      className="px-8 py-3 bg-slate-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-xl shadow-slate-900/20 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2"
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      {saving ? 'Saving...' : 'Save Schedule'}
                    </button>
                  </div>
                </div>
                
                {loading ? (
                  <div className="py-20 flex justify-center"><Loader2 size={32} className="animate-spin text-slate-200" /></div>
                ) : (
                  <div className="overflow-x-auto rounded-3xl border border-slate-100 shadow-sm">
                    <table className="w-full border-separate border-spacing-1 bg-white p-4">
                      <thead>
                        <tr>
                          <th className="text-left text-[10px] font-bold text-slate-300 uppercase tracking-widest p-2 border-r border-b border-slate-100">Time</th>
                          {DAYS.map(day => <th key={day} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2 border-r border-b border-slate-100">{day}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {TIME_SLOTS.map(ts => (
                          <tr key={ts.start}>
                            <td className="text-[10px] font-bold text-slate-400 pr-2 whitespace-nowrap border-r border-b border-slate-100">{ts.label}</td>
                            {DAYS.map((_, dayIdx) => {
                              const key = slotKey(dayIdx, ts.start);
                              const isAvail = grid.has(key);
                              const isClass = classGrid.has(key) || manualClassGrid.has(key);
                              const isDemo = demoGrid.has(key);
                              
                              let color = 'bg-slate-50 border-slate-100';
                              if (isDemo) color = 'bg-amber-500 border-amber-600 text-white';
                              else if (isClass) color = 'bg-blue-600 border-blue-700 text-white';
                              else if (isAvail) color = 'bg-emerald-500 border-emerald-600 text-white';

                              return (
                                <td key={dayIdx} className="border-r border-b border-slate-100">
                                  <button 
                                    onClick={() => {
                                      if (isFrozen) return;
                                      setGrid(prev => {
                                        const next = new Set(prev);
                                        const nextManual = new Set(manualClassGrid);
                                        if (next.has(key)) { next.delete(key); nextManual.add(key); }
                                        else if (nextManual.has(key)) { nextManual.delete(key); }
                                        else { next.add(key); }
                                        setManualClassGrid(nextManual);
                                        return next;
                                      });
                                    }}
                                    className={cn(
                                      "w-full h-8 rounded-lg border text-[10px] font-bold transition-all flex items-center justify-center",
                                      color, isFrozen && "opacity-50 cursor-not-allowed"
                                    )}
                                  >
                                    {(isAvail || isClass || isDemo) ? '✓' : ''}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'assignments' && (
              <div className="space-y-8">
                <section>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl border border-blue-100"><Box size={20} /></div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">Allotted Batches</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active group training sessions</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {stats.batches.map(batch => (
                      <div key={batch.id} className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                        <h4 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{batch.name}</h4>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 text-slate-500 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-slate-100">
                            <Clock size={10} /> {batch.time_slot}
                          </span>
                          <span className="flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-blue-100">
                            <Star size={10} /> {batch.level}
                          </span>
                        </div>
                      </div>
                    ))}
                    {stats.batches.length === 0 && <p className="text-slate-400 italic text-sm py-10 text-center col-span-full border border-dashed rounded-3xl border-slate-200">No batches allotted yet.</p>}
                  </div>
                </section>

                <section>
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"><User size={20} /></div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">Allotted Students</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Direct enrollment through assigned batches</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {stats.students.map(student => (
                      <div key={student.id} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-white shadow-sm border border-slate-100 flex items-center justify-center text-blue-600 font-bold">
                          {student.full_name?.charAt(0) || '?'}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">{student.full_name}</p>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{student.level}</p>
                        </div>
                      </div>
                    ))}
                    {stats.students.length === 0 && <p className="text-slate-400 italic text-sm py-10 text-center col-span-full border border-dashed rounded-3xl border-slate-200">No students assigned yet.</p>}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'absence' && (
              <div className="max-w-md mx-auto py-6 space-y-6">
                <div className="flex items-center gap-4 bg-orange-50 p-6 rounded-3xl border border-orange-100">
                  <div className="w-12 h-12 bg-white text-orange-600 rounded-2xl flex items-center justify-center shadow-sm">
                    <CalendarOff size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Report Absence</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Scheduled or emergency leave</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Start Date</label>
                    <input 
                      type="date"
                      id="absence-start-date"
                      defaultValue={new Date().toISOString().split('T')[0]}
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-bold text-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Absence Duration (Days)</label>
                    <input 
                      type="number"
                      id="absence-duration"
                      min={1}
                      max={60}
                      defaultValue={1}
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-bold text-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block px-1">Reason for Absence</label>
                    <textarea 
                      id="absence-reason"
                      placeholder="e.g. Health Issues, Travel..."
                      className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-bold text-slate-700 min-h-[100px] text-sm"
                    />
                  </div>
                  <button 
                    onClick={() => {
                      const reason = (document.getElementById('absence-reason') as HTMLTextAreaElement)?.value;
                      const startDate = (document.getElementById('absence-start-date') as HTMLInputElement)?.value;
                      const duration = parseInt((document.getElementById('absence-duration') as HTMLInputElement)?.value, 10) || 1;
                      
                      if (!reason.trim()) { toast('Please provide a reason', 'error'); return; }
                      if (!startDate) { toast('Please select a start date', 'error'); return; }
                      
                      handleMarkAbsence(reason, startDate, duration);
                    }}
                    disabled={saving}
                    className="w-full py-4 bg-orange-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-lg shadow-orange-600/20 hover:bg-orange-700 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <CalendarOff size={14} />}
                    {saving ? 'Recording...' : 'Submit Leave Report'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (isPage) {
    return formMarkup;
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-300">
      {formMarkup}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default CoachDetailModal;
