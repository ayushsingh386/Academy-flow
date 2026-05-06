import React, { useState } from 'react';
import { CheckCircle2, Loader2, Hash } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { fetchPublic } from '../lib/api';

// ── Public PIN check-in page — no auth required ─────────────────────────
// Accessible at /attend/:pin or /attend (PIN entered manually)
const AttendanceCheckInPage: React.FC = () => {
  const [pin, setPin] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<{ batchName: string; checkedInAt: string } | null>(null);
  const { toast } = useToast();

  const handleCheckIn = async () => {
    if (!/^\d{6}$/.test(pin)) { toast('Please enter a valid 6-digit PIN', 'error'); return; }
    if (!name.trim()) { toast('Please enter your name', 'error'); return; }

    setLoading(true); 
    try {
      const data = await fetchPublic('/attendance-sessions/pin-checkin', {
        method: 'POST',
        body: JSON.stringify({ pin, student_name: name.trim(), phone: phone.trim() || undefined }),
      });

      setSuccess(data || { batchName: 'Class', checkedInAt: new Date().toISOString() });
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Check-in failed. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-10 text-center space-y-4 animate-in zoom-in-95 duration-500">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <CheckCircle2 size={40} className="text-emerald-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Attendance Marked!</h1>
            <p className="text-slate-500 font-medium mt-1">You're all set for today's class</p>
          </div>
          <div className="p-4 bg-emerald-50 rounded-2xl">
            <p className="text-sm font-bold text-emerald-700">♟ {success.batchName}</p>
            <p className="text-xs text-emerald-600 mt-1">
              {new Date(success.checkedInAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          </div>
          <button onClick={() => { setSuccess(null); setPin(''); setName(''); setPhone(''); }}
            className="w-full py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-all">
            Check in someone else
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">

        {/* Header */}
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-blue-900/30">
            <Hash size={28} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Class Check-In</h1>
          <p className="text-slate-400 text-sm mt-1 font-medium">Enter the PIN your coach shared</p>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-3xl shadow-2xl p-8 space-y-5">

          {/* PIN Input — large digits */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">6-Digit Session PIN</label>
            <input
              type="tel"
              inputMode="numeric"
              value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="● ● ● ● ● ●"
              className="w-full text-center text-3xl font-bold tracking-[1.2rem] py-4 bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white transition-all placeholder:text-slate-200 placeholder:tracking-normal placeholder:text-lg"
            />
            <div className="flex justify-center gap-1.5 mt-2">
              {[0,1,2,3,4,5].map(i => (
                <div key={i} className={`w-2 h-2 rounded-full transition-all ${i < pin.length ? 'bg-blue-500' : 'bg-slate-200'}`} />
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Your Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Arjun Sharma"
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>

          {/* Phone (optional, for matching to student record) */}
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Phone <span className="normal-case font-normal">(optional — to link your record)</span></label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
            />
          </div>

          

          <button
            onClick={handleCheckIn}
            disabled={loading || pin.length < 6 || !name.trim()}
            className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-xl disabled:opacity-40 active:scale-[0.98]">
            {loading ? <><Loader2 size={16} className="animate-spin" />Checking in...</> : <>✓ Mark My Attendance</>}
          </button>

          <p className="text-center text-[10px] text-slate-400 font-medium">
            Ask your coach for today's 6-digit PIN
          </p>
        </div>
      </div>
    </div>
  );
};

export default AttendanceCheckInPage;
