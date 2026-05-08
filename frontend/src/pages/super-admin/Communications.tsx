import React, { useState, useEffect } from 'react';
import { 
  Megaphone, 
  Send, 
  History, 
  Info, 
  AlertTriangle, 
  CheckCircle,
  Clock
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { SystemLog } from '../../types/super-admin';

const Communications: React.FC = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('info');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<SystemLog[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const data = await fetchWithAuth('/superadmin/logs?type=BROADCAST');
      setHistory(data);
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetchWithAuth('/superadmin/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title, message, type })
      });
      toast('Broadcast sent successfully!', 'success');
      setTitle('');
      setMessage('');
      loadHistory();
    } catch (err) {
      console.error('Broadcast failed:', err);
      toast('Failed to send broadcast.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-sm font-bold text-slate-900 tracking-tight">Platform Communications</h1>
        <p className="text-[11px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Global announcements and broadcasts</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Broadcast Form */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Megaphone className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Create New Broadcast</h3>
          </div>

          <form onSubmit={handleBroadcast} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Notification Type</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'info', icon: Info, label: 'Info', color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100' },
                  { id: 'warning', icon: AlertTriangle, label: 'Warning', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100' },
                  { id: 'success', icon: CheckCircle, label: 'Success', color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 transition-all ${
                      type === t.id ? `${t.bg} ${t.border} ${t.color} border-current` : 'bg-white border-slate-100 text-slate-500'
                    }`}
                  >
                    <t.icon className="w-4 h-4" />
                    <span className="text-xs font-bold">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Subject Title</label>
              <input 
                type="text"
                className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
                placeholder="e.g., Scheduled Maintenance"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Message Content</label>
              <textarea 
                className="w-full px-4 py-3 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 h-32"
                placeholder="Write your announcement here..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
            </div>


            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-4 rounded-xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50"
            >
              {loading ? <Clock className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              Send Broadcast to All Users
            </button>
          </form>
        </div>

        {/* Recent Broadcasts */}
        <div className="space-y-4">
          <h3 className="font-bold text-slate-900 px-2">Broadcast History</h3>
          <div className="space-y-4">
            {history.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-200 text-center text-slate-400">
                No recent broadcasts found
              </div>
            ) : history.slice(0, 5).map((item, i) => (
              <div key={i} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:border-slate-200 transition-all">
                <div className="flex justify-between items-start mb-3">
                  <div className={`p-2 rounded-lg ${
                    item.log_type === 'success' ? 'bg-green-50 text-green-600' : 
                    item.log_type === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'
                  }`}>
                    <Megaphone className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 mb-1">{item.message.split(': ')[0] || 'System Broadcast'}</h4>
                <p className="text-xs text-slate-500 line-clamp-2">{item.message.split(': ')[1] || item.message}</p>
              </div>
            ))}
          </div>
          <button className="w-full py-3 text-sm font-bold text-slate-500 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2">
            <History className="w-4 h-4" />
            View Full History
          </button>
        </div>
      </div>
    </div>
  );
};

export default Communications;
