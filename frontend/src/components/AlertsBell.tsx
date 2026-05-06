import React, { useState, useEffect, useRef } from 'react';
import { Bell, X, CheckCircle, AlertTriangle, Info, Shield, CalendarOff, Clock, ExternalLink } from 'lucide-react';
import { useAlerts, type Alert } from '../context/AlertContext';
import { fetchWithAuth } from '../lib/api';
import { useNavigate } from 'react-router-dom';

// ── Emergency count badge (polling /emergency-logs/open-count) ──────────────
const useEmergencyCount = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const data = await fetchWithAuth('/emergency-logs/open-count');
        setCount(data?.count ?? 0);
      } catch { /* non-blocking */ }
    };

    fetchCount();
    const interval = setInterval(fetchCount, 60_000); // poll every 60s
    return () => clearInterval(interval);
  }, []);

  return count;
};

// ── Icon + color per alert type ─────────────────────────────────────────────
const getAlertConfig = (type: string) => {
  switch (type) {
    case 'MISSED_FOLLOWUP':
      return { icon: <Clock className="text-amber-500" size={16} />, badge: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' };
    case 'EMERGENCY':
    case 'COACH_ABSENCE':
      return { icon: <Shield className="text-red-500" size={16} />, badge: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' };
    case 'SESSION_EXHAUSTED':
    case 'SESSION_LOW':
      return { icon: <AlertTriangle className="text-orange-500" size={16} />, badge: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' };
    case 'PENDING_FOLLOWUP':
      return { icon: <CalendarOff className="text-blue-500" size={16} />, badge: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' };
    default:
      return { icon: <Info className="text-slate-500" size={16} />, badge: 'bg-slate-50 text-slate-600 border-slate-200', dot: 'bg-slate-400' };
  }
};

const AlertsBell: React.FC = () => {
  const { alerts, resolveAlert } = useAlerts();
  const [isOpen, setIsOpen] = useState(false);
  const emergencyCount = useEmergencyCount();
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);

  // Close panel when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  const totalCount = alerts.length + emergencyCount;

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="h-10 w-10 flex items-center justify-center rounded-2xl bg-white border border-slate-100 text-slate-400 cursor-pointer hover:bg-slate-50 transition-all shadow-sm relative"
        aria-label="Notifications"
      >
        <Bell size={20} className={totalCount > 0 ? 'text-slate-700' : 'text-slate-400'} />
        {totalCount > 0 && (
          <span className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 flex items-center justify-center rounded-full text-[10px] font-bold border-2 border-white shadow-sm ${
            emergencyCount > 0 ? 'bg-red-600 text-white animate-pulse' : 'bg-rose-500 text-white animate-bounce'
          }`}>
            {totalCount > 9 ? '9+' : totalCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {isOpen && (
        <div className="absolute right-0 mt-3 w-96 bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-[200] animate-in slide-in-from-top-2 duration-200">
          
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-sm">Notifications</h3>
              {totalCount > 0 && (
                <span className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                  {totalCount}
                </span>
              )}
            </div>
            <button onClick={() => setIsOpen(false)} className="text-slate-300 hover:text-slate-600 transition-colors p-1">
              <X size={16} />
            </button>
          </div>

          <div className="max-h-[480px] overflow-y-auto">

            {/* ── Emergency section (live from backend) ── */}
            {emergencyCount > 0 && (
              <div className="p-3 border-b border-slate-100">
                <button
                  onClick={() => { navigate('/emergency-log'); setIsOpen(false); }}
                  className="w-full flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-2xl hover:bg-red-100 transition-all text-left group"
                >
                  <div className="w-9 h-9 bg-red-600 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                    <Shield size={16} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-red-700">
                      {emergencyCount} Open Emergency{emergencyCount > 1 ? ' Alerts' : ' Alert'}
                    </p>
                    <p className="text-xs text-red-500 font-medium">Tap to view & resolve</p>
                  </div>
                  <ExternalLink size={14} className="text-red-400 shrink-0" />
                </button>
              </div>
            )}

            {/* ── Regular alerts ── */}
            {alerts.length === 0 && emergencyCount === 0 ? (
              <div className="p-12 text-center">
                <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                  <Bell className="text-slate-200" size={26} />
                </div>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest leading-relaxed">
                  System is stable<br />No active alerts
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {alerts.map((alert: Alert) => {
                  const cfg = getAlertConfig(alert.type);
                  return (
                    <div key={alert.id} className="px-4 py-3.5 hover:bg-slate-50 transition-colors group">
                      <div className="flex gap-3 items-start">
                        <div className="mt-0.5 shrink-0">{cfg.icon}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${cfg.badge}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                              {alert.type.replace(/_/g, ' ')}
                            </span>
                            <button
                              onClick={() => resolveAlert(alert.id)}
                              className="p-1 text-slate-300 hover:text-emerald-500 transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                              title="Resolve"
                            >
                              <CheckCircle size={14} />
                            </button>
                          </div>
                          <p className="text-xs font-bold text-slate-700 leading-relaxed">{alert.content}</p>
                          <p className="text-[10px] text-slate-400 mt-1.5 font-medium">
                            {new Date(alert.created_at).toLocaleString('en-IN', {
                              day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {totalCount > 0 && (
            <div className="p-3 border-t border-slate-100 bg-slate-50/50">
              <button
                onClick={() => { navigate('/emergency-log'); setIsOpen(false); }}
                className="w-full py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all"
              >
                View Emergency Log →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AlertsBell;
