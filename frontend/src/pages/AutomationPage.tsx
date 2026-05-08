import React, { useState, useEffect, useCallback } from 'react';
import { 
  Zap, MessageCircle, Clock, Plus, Edit2, Trash2, 
  CheckCircle2, AlertTriangle, ChevronRight, Settings,
  History, Sliders, Save, X, Loader2, Info
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';

// ── Types ──────────────────────────────────────────────────────────────────
interface AutomationRule {
  id: string;
  name: string;
  trigger_event: string;
  action_type: string;
  action_config: any;
  delay_minutes: number;
  is_active: boolean;
}

interface WhatsAppTemplate {
  id: string;
  trigger_event: string;
  message_body: string;
  meta_template_name?: string;
  is_active: boolean;
}

interface WhatsAppLog {
  id: string;
  recipient_phone: string;
  message_type: string;
  content: string;
  status: 'sent' | 'failed' | 'delivered' | 'read';
  created_at: string;
  error_message?: string;
}

const TRIGGER_EVENTS = [
  { id: 'lead_created', label: 'New Lead Created', icon: Zap },
  { id: 'demo_scheduled', label: 'Demo Scheduled', icon: Clock },
  { id: 'demo_completed', label: 'Demo Completed', icon: CheckCircle2 },
  { id: 'payment_due', label: 'Payment Due', icon: AlertTriangle },
  { id: 'attendance_missed', label: 'Attendance Missed', icon: X },
];

const ACTION_TYPES = [
  { id: 'send_whatsapp', label: 'Send WhatsApp Message', icon: MessageCircle },
  { id: 'assign_sales', label: 'Assign Sales Rep', icon: Settings },
  { id: 'create_task', label: 'Create Follow-up Task', icon: Plus },
  { id: 'auto_assign', label: 'Auto-Assign Coach', icon: Sliders },
];

const AutomationPage: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'workflows' | 'templates' | 'logs'>('workflows');
  
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [logs, setLogs] = useState<WhatsAppLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modal states
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState<Partial<AutomationRule> | null>(null);
  
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Partial<WhatsAppTemplate> | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // For now we use generic fetchWithAuth. We might need specific endpoints for rules later.
      const [rulesData, templatesData, logsData] = await Promise.all([
        fetchWithAuth('/automation/rules'), 
        fetchWithAuth('/messages/templates'), 
        fetchWithAuth('/automation/logs'),
      ]);
      setRules(rulesData || []);
      setTemplates(templatesData || []);
      setLogs(logsData || []);
    } catch (err: any) {
      console.error('[AutomationPage] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSaveRule = async () => {
    if (!editingRule?.name || editingRule.name.trim() === '') {
      toast('Please provide a name for this automation rule', 'error');
      return;
    }
    if (!editingRule?.trigger_event || !editingRule?.action_type) {
      toast('Please select a trigger and an action', 'error');
      return;
    }
    setSaving(true);
    try {
      const method = editingRule.id ? 'PUT' : 'POST';
      const url = editingRule.id ? `/automation/rules/${editingRule.id}` : '/automation/rules';
      
      await fetchWithAuth(url, {
        method,
        body: JSON.stringify(editingRule)
      });
      
      toast(`Rule ${editingRule.id ? 'updated' : 'created'} successfully`, 'success');
      setShowRuleModal(false);
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate?.trigger_event || !editingTemplate?.message_body) return;
    setSaving(true);
    try {
      await fetchWithAuth('/messages/template', {
        method: 'POST',
        body: JSON.stringify(editingTemplate)
      });
      
      toast('Template saved successfully', 'success');
      setShowTemplateModal(false);
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteRule = async (id: string) => {
    if (!confirm('Are you sure you want to delete this rule?')) return;
    try {
      await fetchWithAuth(`/automation/rules/${id}`, { method: 'DELETE' });
      toast('Rule deleted', 'success');
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-xl shadow-slate-200/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50/50 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-4 mb-2">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Zap className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Automation Engine</h1>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Smart workflows for lead engagement</p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3 relative">
          <button 
            onClick={() => {
              if (activeTab === 'workflows') {
                setEditingRule({ name: '', trigger_event: 'lead_created', action_type: 'send_whatsapp', delay_minutes: 0, is_active: true });
                setShowRuleModal(true);
              } else if (activeTab === 'templates') {
                setEditingTemplate({ trigger_event: 'lead_created', message_body: '', is_active: true });
                setShowTemplateModal(true);
              }
            }}
            className="flex items-center gap-2 px-6 py-3.5 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 active:scale-95"
          >
            <Plus size={18} />
            {activeTab === 'workflows' ? 'Create Rule' : 'Add Template'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100/50 backdrop-blur-md rounded-2xl w-fit border border-slate-200/50">
        {[
          { id: 'workflows', label: 'Workflows', icon: Sliders },
          { id: 'templates', label: 'Message Templates', icon: MessageCircle },
          { id: 'logs',      label: 'Audit Logs', icon: History },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex items-center gap-2.5 px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-all",
              activeTab === tab.id 
                ? "bg-white text-slate-900 shadow-sm border border-slate-200/50" 
                : "text-slate-400 hover:text-slate-600 hover:bg-white/50"
            )}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 gap-6">
        
        {activeTab === 'workflows' && (
          <div className="space-y-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-dashed border-slate-200">
                <Loader2 className="animate-spin text-blue-600 mb-4" size={32} />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Workflows...</p>
              </div>
            ) : rules.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-dashed border-slate-200 text-center px-8">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                  <Zap className="text-slate-300" size={32} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">No active workflows</h3>
                <p className="text-sm text-slate-500 max-w-sm">Automate your lead follow-ups, demo reminders, and team assignments to save time and convert more leads.</p>
                <button 
                  onClick={() => {
                    setEditingRule({ name: '', trigger_event: 'lead_created', action_type: 'send_whatsapp', delay_minutes: 0, is_active: true });
                    setShowRuleModal(true);
                  }}
                  className="mt-6 px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-blue-700 transition-all"
                >
                  Create Your First Rule
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {rules.map(rule => (
                  <div key={rule.id} className="group bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all relative overflow-hidden">
                    <div className={cn("absolute top-0 right-0 w-1.5 h-full", rule.is_active ? "bg-emerald-500" : "bg-slate-200")} />
                    
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                          {TRIGGER_EVENTS.find(e => e.id === rule.trigger_event)?.icon ? React.createElement(TRIGGER_EVENTS.find(e => e.id === rule.trigger_event)!.icon, { size: 18 }) : <Zap size={18} />}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900">
                            {rule.name}
                          </span>
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                            {TRIGGER_EVENTS.find(e => e.id === rule.trigger_event)?.label || rule.trigger_event}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditingRule(rule); setShowRuleModal(true); }} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all">
                          <Edit2 size={14} />
                        </button>
                        <button onClick={() => deleteRule(rule.id)} className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 mb-6">
                      <div className="flex-1 h-[1px] bg-slate-100" />
                      <div className="p-1 bg-slate-50 border border-slate-100 rounded-lg">
                        <ChevronRight className="text-slate-300" size={14} />
                      </div>
                      <div className="flex-1 h-[1px] bg-slate-100" />
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-slate-900 text-white rounded-xl">
                        {ACTION_TYPES.find(a => a.id === rule.action_type)?.icon ? React.createElement(ACTION_TYPES.find(a => a.id === rule.action_type)!.icon, { size: 18 }) : <Settings size={18} />}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-900">
                          {ACTION_TYPES.find(a => a.id === rule.action_type)?.label || rule.action_type}
                        </span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Immediate Action</span>
                      </div>
                    </div>

                    {rule.delay_minutes > 0 && (
                      <div className="mt-4 flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-100 rounded-xl text-[10px] font-bold text-amber-700">
                        <Clock size={12} />
                        Delayed by {rule.delay_minutes} minutes
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'templates' && (
          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
             <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Trigger Event</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Message Preview</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Meta Name</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Ops</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {templates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-8 py-20 text-center text-slate-400 italic font-medium">No templates defined yet</td>
                    </tr>
                  ) : (
                    templates.map(tpl => (
                      <tr key={tpl.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-8 py-6">
                          <span className="text-xs font-bold text-slate-900">{TRIGGER_EVENTS.find(e => e.id === tpl.trigger_event)?.label || tpl.trigger_event}</span>
                        </td>
                        <td className="px-8 py-6 max-w-xs">
                          <p className="text-xs text-slate-500 line-clamp-1">{tpl.message_body}</p>
                        </td>
                        <td className="px-8 py-6">
                          <code className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg">
                            {tpl.meta_template_name || 'N/A'}
                          </code>
                        </td>
                        <td className="px-8 py-6">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest",
                            tpl.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                          )}>
                            {tpl.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-8 py-6 text-right">
                          <button onClick={() => { setEditingTemplate(tpl); setShowTemplateModal(true); }} className="p-2 text-slate-400 hover:text-blue-600 transition-all">
                            <Edit2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
             </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recipient</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Content</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sent Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-8 py-20 text-center text-slate-400 italic font-medium">No logs available</td>
                    </tr>
                  ) : (
                    logs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-8 py-6">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">{log.recipient_phone}</span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{log.message_type}</span>
                          </div>
                        </td>
                        <td className="px-8 py-6 max-w-sm">
                          <p className="text-xs text-slate-500 line-clamp-1">{log.content}</p>
                        </td>
                        <td className="px-8 py-6">
                           <div className="flex items-center gap-2">
                             <div className={cn("w-2 h-2 rounded-full", 
                               log.status === 'sent' ? 'bg-blue-500' : 
                               log.status === 'failed' ? 'bg-rose-500' : 'bg-emerald-500'
                             )} />
                             <span className="text-xs font-bold text-slate-700 capitalize">{log.status}</span>
                             {log.error_message && (
                               <span title={log.error_message}>
                                 <Info size={14} className="text-rose-400 cursor-help" />
                               </span>
                             )}
                           </div>
                        </td>
                        <td className="px-8 py-6">
                          <span className="text-xs font-bold text-slate-500">
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Rule Modal */}
      {showRuleModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="bg-slate-900 p-8 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">
                  {editingRule?.id ? 'Edit Workflow Rule' : 'New Workflow Rule'}
                </h3>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Configure automation trigger and action</p>
              </div>
              <button onClick={() => setShowRuleModal(false)} className="p-2 text-slate-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-8 space-y-6 overflow-y-auto">
              {/* Name */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Rule Name</label>
                <input 
                  type="text"
                  value={editingRule?.name || ''}
                  onChange={e => setEditingRule(prev => ({ ...prev!, name: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all"
                  placeholder="e.g. Welcome Message for New Leads"
                />
              </div>

              {/* Trigger */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Trigger Event</label>
                <div className="grid grid-cols-1 gap-2">
                  {TRIGGER_EVENTS.map(event => (
                    <button 
                      key={event.id}
                      onClick={() => setEditingRule(prev => ({ ...prev!, trigger_event: event.id }))}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition-all",
                        editingRule?.trigger_event === event.id 
                          ? "border-blue-600 bg-blue-50/50" 
                          : "border-slate-100 hover:border-slate-200"
                      )}
                    >
                      <div className={cn("p-2 rounded-xl", editingRule?.trigger_event === event.id ? "bg-blue-600 text-white" : "bg-slate-50 text-slate-400")}>
                        <event.icon size={18} />
                      </div>
                      <span className={cn("text-sm font-bold", editingRule?.trigger_event === event.id ? "text-slate-900" : "text-slate-600")}>
                        {event.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Action */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Action to Execute</label>
                <div className="grid grid-cols-1 gap-2">
                  {ACTION_TYPES.map(action => (
                    <button 
                      key={action.id}
                      onClick={() => setEditingRule(prev => ({ ...prev!, action_type: action.id }))}
                      className={cn(
                        "flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition-all",
                        editingRule?.action_type === action.id 
                          ? "border-slate-900 bg-slate-50" 
                          : "border-slate-100 hover:border-slate-200"
                      )}
                    >
                      <div className={cn("p-2 rounded-xl", editingRule?.action_type === action.id ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-400")}>
                        <action.icon size={18} />
                      </div>
                      <span className={cn("text-sm font-bold", editingRule?.action_type === action.id ? "text-slate-900" : "text-slate-600")}>
                        {action.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delay */}
              <div className="pt-4 border-t border-slate-100">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Delay (Minutes)</label>
                <input 
                  type="number"
                  value={editingRule?.delay_minutes || 0}
                  onChange={e => setEditingRule(prev => ({ ...prev!, delay_minutes: parseInt(e.target.value) || 0 }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all"
                  placeholder="0 for immediate action"
                />
              </div>
            </div>

            <div className="p-8 bg-slate-50 border-t border-slate-100 flex items-center gap-3 shrink-0">
              <button 
                onClick={() => setShowRuleModal(false)}
                className="flex-1 px-6 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-100 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleSaveRule}
                disabled={saving}
                className="flex-[2] px-6 py-4 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {editingRule?.id ? 'Update Rule' : 'Create Rule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="bg-slate-900 p-8 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">WhatsApp Template</h3>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Design your automated message</p>
              </div>
              <button onClick={() => setShowTemplateModal(false)} className="p-2 text-slate-400 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-8 space-y-6 overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Event Connection</label>
                <select 
                  value={editingTemplate?.trigger_event}
                  onChange={e => setEditingTemplate(prev => ({ ...prev!, trigger_event: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 appearance-none"
                >
                  {TRIGGER_EVENTS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Message Body</label>
                <textarea 
                  value={editingTemplate?.message_body || ''}
                  onChange={e => setEditingTemplate(prev => ({ ...prev!, message_body: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[150px] resize-none"
                  placeholder="Hi {{name}}, welcome to our academy!"
                />
                <p className="mt-2 text-[10px] text-slate-400 font-bold uppercase tracking-wider">Variables: {'{{'}name{'}}'} {'{{'}date{'}}'} {'{{'}amount{'}}'}</p>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Meta Template Name (Optional)</label>
                <input 
                  type="text"
                  value={editingTemplate?.meta_template_name || ''}
                  onChange={e => setEditingTemplate(prev => ({ ...prev!, meta_template_name: e.target.value }))}
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g. welcome_message"
                />
                <p className="mt-1.5 text-[9px] text-slate-400 italic">Required for template-based messaging outside the 24h window.</p>
              </div>
            </div>

            <div className="p-8 bg-slate-50 border-t border-slate-100 flex items-center gap-3 shrink-0">
              <button 
                onClick={() => setShowTemplateModal(false)}
                className="flex-1 px-6 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-100 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleSaveTemplate}
                disabled={saving}
                className="flex-[2] px-6 py-4 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AutomationPage;
