import React, { useState, useEffect } from 'react';
import { 
  Save, 
  RefreshCw, 
  Shield, 
  Zap, 
  MessageSquare, 
  Trophy,
  Loader2,
  Lock,
  Globe,
  Settings as SettingsIcon,
  Sparkles,
  Clock
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

interface PlatformSettings {
  trialDays: number;
  defaultPlanLimits: {
    students: number;
    coaches: number;
  };
  featureToggles: {
    aiFeatures: boolean;
    whatsappAutomation: boolean;
    tournaments: boolean;
    [key: string]: boolean;
  };
  maintenanceMode: boolean;
}

const Settings: React.FC = () => {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await fetchWithAuth('/superadmin/settings');
      setSettings(data);
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetchWithAuth('/superadmin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings)
      });
      toast('Platform settings updated successfully', 'success');
    } catch (err: unknown) {
      console.error('Save failed:', err);
      const message = err instanceof Error ? err.message : 'Failed to save settings';
      toast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Accessing platform config...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
            <SettingsIcon className="w-4 h-4 text-indigo-600" />
            Global Platform Configuration
          </h1>
          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">Manage core system variables and feature flags</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 bg-slate-900 text-white px-8 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 disabled:opacity-50"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Synchronize Configuration
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Trial & Limits */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Shield size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Registration & Quotas</h2>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Control default academy parameters</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Trial Window (Days)</label>
                <div className="relative group">
                  <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <input 
                    type="number" 
                    value={settings?.trialDays || 0}
                    onChange={(e) => setSettings(prev => prev ? { ...prev, trialDays: parseInt(e.target.value) } : null)}
                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border-none rounded-2xl text-sm font-bold text-slate-800 focus:ring-4 focus:ring-indigo-500/5 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Student Capacity (Free Tier)</label>
                <div className="relative group">
                  <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <input 
                    type="number" 
                    value={settings?.defaultPlanLimits?.students || 0}
                    onChange={(e) => setSettings(prev => prev ? { 
                      ...prev, 
                      defaultPlanLimits: { ...prev.defaultPlanLimits, students: parseInt(e.target.value) } 
                    } : null)}
                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border-none rounded-2xl text-sm font-bold text-slate-800 focus:ring-4 focus:ring-indigo-500/5 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-widest ml-1">Staff Capacity (Free Tier)</label>
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <input 
                    type="number" 
                    value={settings?.defaultPlanLimits?.coaches || 0}
                    onChange={(e) => setSettings(prev => prev ? { 
                      ...prev, 
                      defaultPlanLimits: { ...prev.defaultPlanLimits, coaches: parseInt(e.target.value) } 
                    } : null)}
                    className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border-none rounded-2xl text-sm font-bold text-slate-800 focus:ring-4 focus:ring-indigo-500/5 transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* System Status */}
          <div className="bg-slate-900 p-8 rounded-[32px] text-white relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-700">
              <Zap size={120} />
            </div>
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-red-500/20 text-red-400 rounded-xl">
                    <Shield size={20} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold">Critical System Override</h2>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Maintenance mode status</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer scale-110">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={!!settings?.maintenanceMode}
                    onChange={(e) => setSettings(prev => prev ? { ...prev, maintenanceMode: e.target.checked } : null)}
                  />
                  <div className="w-12 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-500"></div>
                </label>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>Warning:</strong> Active maintenance mode will instantly disconnect all tenant users and block new sessions. Only Super Admin accounts will retain access to the infrastructure.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Toggles */}
        <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-8 h-fit">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 text-amber-500 rounded-xl">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Feature Flags</h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Enable/Disable platform modules</p>
            </div>
          </div>

          <div className="space-y-4">
            {[
              { id: 'aiFeatures', label: 'AI Cognitive Assistance', icon: RefreshCw, color: 'text-indigo-600', bg: 'bg-indigo-50' },
              { id: 'whatsappAutomation', label: 'WhatsApp CRM Connect', icon: MessageSquare, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { id: 'tournaments', label: 'Pro Tournament Engine', icon: Trophy, color: 'text-amber-600', bg: 'bg-amber-50' }
            ].map((feature) => (
              <div key={feature.id} className="group flex items-center justify-between p-4 bg-slate-50/50 hover:bg-slate-50 rounded-2xl transition-all duration-300">
                <div className="flex items-center gap-4">
                  <div className={`p-2.5 ${feature.bg} ${feature.color} rounded-xl shadow-sm transition-transform duration-300 group-hover:scale-110`}>
                    <feature.icon size={16} />
                  </div>
                  <span className="text-xs font-bold text-slate-700">{feature.label}</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={!!settings?.featureToggles?.[feature.id]}
                    onChange={(e) => setSettings(prev => prev ? {
                      ...prev,
                      featureToggles: { ...prev.featureToggles, [feature.id]: e.target.checked }
                    } : null)}
                  />
                  <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            ))}
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-[10px] text-slate-400 font-bold text-center leading-relaxed">
              New features deployed to production will appear here for controlled rollout.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;

export { Settings };
