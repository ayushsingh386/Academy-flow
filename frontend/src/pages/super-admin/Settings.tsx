import React, { useState, useEffect } from 'react';
import { 
  Save, 
  RefreshCw, 
  Shield, 
  Zap, 
  MessageSquare, 
  Trophy,
  Loader2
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
      toast('Settings saved successfully', 'success');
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
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-sm font-bold text-slate-900 tracking-tight">Platform Settings</h1>
          <p className="text-[11px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Configure global platform behavior</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-sm disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          Save Changes
        </button>
      </div>


      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Trial & Limits */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-bold">
            <Shield className="w-4 h-4 text-indigo-600" />
            <span className="text-sm font-bold">Registration & Limits</span>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Default Trial Period (Days)</label>
              <input 
                type="number" 
                value={settings?.trialDays || 0}
                onChange={(e) => setSettings(prev => prev ? { ...prev, trialDays: parseInt(e.target.value) } : null)}
                className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Max Students (Free)</label>
                <input 
                  type="number" 
                  value={settings?.defaultPlanLimits?.students || 0}
                  onChange={(e) => setSettings(prev => prev ? { 
                    ...prev, 
                    defaultPlanLimits: { ...prev.defaultPlanLimits, students: parseInt(e.target.value) } 
                  } : null)}
                  className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Max Coaches (Free)</label>
                <input 
                  type="number" 
                  value={settings?.defaultPlanLimits?.coaches || 0}
                  onChange={(e) => setSettings(prev => prev ? { 
                    ...prev, 
                    defaultPlanLimits: { ...prev.defaultPlanLimits, coaches: parseInt(e.target.value) } 
                  } : null)}
                  className="w-full px-4 py-2 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Feature Toggles */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-bold">
            <Zap className="w-5 h-5 text-amber-500" />
            Feature Toggles
          </div>
          <div className="space-y-3">
            {[
              { id: 'aiFeatures', label: 'AI Assistance', icon: RefreshCw },
              { id: 'whatsappAutomation', label: 'WhatsApp Automation', icon: MessageSquare },
              { id: 'tournaments', label: 'Tournament Module', icon: Trophy }
            ].map((feature) => (
              <div key={feature.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-lg shadow-sm text-slate-600">
                    <feature.icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium text-slate-700">{feature.label}</span>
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
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* System Status */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4 md:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <Shield className="w-5 h-5 text-red-500" />
              Maintenance Mode
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                className="sr-only peer"
                checked={!!settings?.maintenanceMode}
                onChange={(e) => setSettings(prev => prev ? { ...prev, maintenanceMode: e.target.checked } : null)}
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
            </label>
          </div>
          <p className="text-sm text-slate-500 bg-slate-50 p-4 rounded-xl border border-slate-100">
            <strong>Warning:</strong> Enabling maintenance mode will block access for all users except Super Admins. Use this only for critical system updates.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Settings;
