import React, { useState, useEffect, useCallback } from 'react';
import {
  Send, CreditCard, Target, RefreshCw,
  CheckCircle2, XCircle, Clock, Loader2, ChevronDown,
  MessageCircle, Mail, Smartphone, BarChart2, Globe, MoreVertical, Zap, Users
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../lib/utils';
import { useToast } from '../context/ToastContext';

// ── Types ──────────────────────────────────────────────────────────────────
interface CommLog {
  id: string;
  channel: 'whatsapp' | 'email' | 'sms';
  recipient_group: string;
  message_body: string;
  recipient_count: number;
  success_count: number;
  failure_count: number;
  sent_at: string;
}

interface Batch { id: string; name: string; }

const CHANNEL_META = {
  whatsapp: { label: 'WhatsApp', icon: MessageCircle, color: 'bg-green-100 text-green-700 border-green-200', badge: 'bg-green-500' },
  email:    { label: 'Email',    icon: Mail,          color: 'bg-blue-100 text-blue-700 border-blue-200',   badge: 'bg-blue-500' },
  sms:      { label: 'SMS',      icon: Smartphone,    color: 'bg-purple-100 text-purple-700 border-purple-200', badge: 'bg-purple-500' },
};

const RECIPIENT_GROUPS = [
  { id: 'all_students',       label: 'All Students',          icon: Users,         desc: 'Send to every student in academy' },
  { id: 'overdue_payments',   label: 'Overdue Payments',      icon: CreditCard,    desc: 'Students with pending dues' },
  { id: 'unconverted_leads',  label: 'Unconverted Leads',     icon: Target,        desc: 'Leads not yet converted' },
  { id: 'batch',              label: 'Specific Batch',        icon: Globe,         desc: 'Select a batch below' },
];

const TEMPLATES = [
  { label: 'Fee Reminder', text: 'Dear Parent,\n\nThis is a reminder that the fees for {student_name} are due. Please complete your payment at your earliest convenience to avoid any disruption.\n\nRegards,\nThe Academy' },
  { label: 'Holiday Notice', text: 'Dear Parents,\n\nPlease note that the academy will be closed on {date} for {reason}. Sessions will resume as normal from {resume_date}.\n\nThank you for your understanding.' },
  { label: 'Tournament Alert', text: '🏆 Event Alert!\n\nWe are organizing an internal event on {date}. Registration is open. Contact us to register your child!\n\nThe Academy' },
  { label: 'Demo Invite', text: 'Hi {name}!\n\nWe\'d love to invite you for a FREE demo session at our academy. The demo is scheduled for {date} at {time}.\n\nCall us to confirm your spot!' },
];

const CommunicationsPage: React.FC = () => {
  const { academy } = useAuth();
  const [logs, setLogs] = useState<CommLog[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const { toast } = useToast();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  // Compose state
  const [channel, setChannel] = useState<'whatsapp' | 'email' | 'sms'>('whatsapp');
  const [recipientGroup, setRecipientGroup] = useState('batch');
  const [batchId, setBatchId] = useState('');
  const [retryPhones, setRetryPhones] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Persistence for failed message retries
  useEffect(() => {
    const saved = localStorage.getItem('COMM_RETRY_PHONES');
    if (saved) {
      try {
        setRetryPhones(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse saved retry phones', e);
      }
    }
  }, []);

  useEffect(() => {
    if (retryPhones) {
      localStorage.setItem('COMM_RETRY_PHONES', JSON.stringify(retryPhones));
    } else {
      localStorage.removeItem('COMM_RETRY_PHONES');
    }
  }, [retryPhones]);

  const loadLogs = useCallback(async () => {
    if (!academy) return;
    setLogsLoading(true);
    try {
      const [logData, batchData] = await Promise.all([
        fetchWithAuth('/communications/logs'),
        fetchWithAuth('/batches'),
      ]);
      setLogs(logData || []);
      setBatches(batchData || []);
    } catch {
      // Logs not critical — don't block UI
    } finally {
      setLogsLoading(false);
    }
  }, [academy]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleSend = async (customRetryPhones?: string[]) => {
    if (!message.trim()) { toast('Message is required', 'error'); return; }
    if (!customRetryPhones && recipientGroup === 'batch' && !batchId) { toast('Select a batch', 'error'); return; }

    setSending(true); setSuccessMsg(null);
    if (!customRetryPhones) {
      setRetryPhones(null);
      localStorage.removeItem('COMM_RETRY_PHONES');
    }
    try {
      const result = await fetchWithAuth('/communications/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          recipient_group: customRetryPhones ? 'RETRY' : recipientGroup,
          message_body: message.trim(),
          batch_id: recipientGroup === 'batch' ? batchId : undefined,
          retry_phones: customRetryPhones
        }),
      }) as { recipientCount: number; successCount: number; failureCount: number; failedPhones?: string[] };

      if (result.failureCount > 0 && result.failedPhones) {
        setRetryPhones(result.failedPhones);
        setSuccessMsg(`⚠️ Partial success: ${result.successCount}/${result.recipientCount} sent. ${result.failureCount} failed.`);
      } else {
        setSuccessMsg(`✅ Sent to all ${result.successCount} recipients`);
        setRetryPhones(null);
        setMessage('');
      }
      loadLogs();
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : 'Broadcast failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const charCount = message.length;
  const isOverLimit = charCount > 4000;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-700">

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <MessageCircle className="text-blue-600" size={24} />
            Communication Center
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">Send bulk messages to students and parents</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* ── Compose Panel ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
            <div className="bg-slate-900 px-8 py-5">
              <h2 className="text-base font-bold text-white">Compose Broadcast</h2>
              <p className="text-xs text-slate-400 mt-0.5">Send to a targeted group instantly</p>
            </div>

            <div className="p-8 space-y-6">

              {/* Channel Selector */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Channel</label>
                <div className="grid grid-cols-3 gap-3">
                  {(Object.entries(CHANNEL_META) as [keyof typeof CHANNEL_META, typeof CHANNEL_META[keyof typeof CHANNEL_META]][]).map(([key, meta]) => (
                    <button key={key} onClick={() => setChannel(key)}
                      className={cn('flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all text-sm font-bold',
                        channel === key ? 'border-slate-900 bg-slate-50 text-slate-900' : 'border-slate-200 text-slate-400 hover:border-slate-300')}>
                      <meta.icon size={20} />
                      {meta.label}
                      {key !== 'whatsapp' && <span className="text-[9px] font-bold text-amber-500 uppercase tracking-wide">Soon</span>}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recipient Group */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Recipient Group</label>
                <div className="space-y-2">
                  {RECIPIENT_GROUPS.map(group => (
                    <label key={group.id}
                      className={cn('flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-all',
                        recipientGroup === group.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300')}>
                      <input type="radio" name="recipient_group" value={group.id}
                        checked={recipientGroup === group.id}
                        onChange={() => setRecipientGroup(group.id)}
                        className="text-blue-600 focus:ring-blue-500" />
                      <group.icon size={16} className={recipientGroup === group.id ? 'text-blue-600' : 'text-slate-400'} />
                      <div>
                        <p className="text-sm font-bold text-slate-900">{group.label}</p>
                        <p className="text-[10px] text-slate-400">{group.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                {recipientGroup === 'batch' && (
                  <select value={batchId} onChange={e => setBatchId(e.target.value)}
                    className="mt-3 w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none">
                    <option value="">Select batch...</option>
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                )}
              </div>

              {/* Message Composer */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Message</label>
                  <button onClick={() => setShowTemplates(p => !p)}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 uppercase tracking-widest hover:text-blue-700">
                    Templates <ChevronDown size={11} className={cn('transition-transform', showTemplates && 'rotate-180')} />
                  </button>
                </div>

                {showTemplates && (
                  <div className="mb-3 grid grid-cols-2 gap-2">
                    {TEMPLATES.map(t => (
                      <button key={t.label} onClick={() => { setMessage(t.text); setShowTemplates(false); }}
                        className="text-left px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 hover:border-blue-400 hover:bg-blue-50 transition-all">
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Type your message here...\n\nUse {student_name}, {date}, {amount} as variables."
                  rows={6}
                  className={cn('w-full px-4 py-3 bg-slate-50 border rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none',
                    isOverLimit ? 'border-red-300' : 'border-slate-200')} />
                <div className="flex items-center justify-between mt-1.5">
                  <p className="text-[10px] text-slate-400">Variables: {'{'} student_name {'}'} {'{'} amount {'}'} {'{'} date {'}'}</p>
                  <p className={cn('text-[10px] font-bold', isOverLimit ? 'text-red-500' : 'text-slate-400')}>{charCount}/4000</p>
                </div>
              </div>

              {/* Feedback */}
              {successMsg && <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs font-bold text-emerald-700"><CheckCircle2 size={13}/>{successMsg}</div>}

              {/* Send Buttons */}
              <div className="flex flex-col gap-3">
                <button onClick={() => handleSend()} disabled={sending || isOverLimit || !message.trim()}
                  className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-xl shadow-slate-900/10 disabled:opacity-50 active:scale-[0.98]">
                  {sending ? <><Loader2 size={16} className="animate-spin" />Sending...</> : <><Send size={16} />Send Broadcast</>}
                </button>

                {retryPhones && retryPhones.length > 0 && (
                  <button onClick={() => handleSend(retryPhones)} disabled={sending || isOverLimit}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-xl shadow-blue-600/10 active:scale-[0.98]">
                    <RefreshCw size={16} className={sending ? 'animate-spin' : ''} />
                    Retry Failed Only ({retryPhones.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Delivery Logs ── */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Delivery History</h2>
            <button onClick={loadLogs} className="p-2 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded-xl transition-all">
              <RefreshCw size={13} />
            </button>
          </div>

          <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/40 overflow-hidden relative">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Channel & Group</th>
                    <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Message Content</th>
                    <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Performance</th>
                    <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <div className="flex items-center gap-2 italic">
                        <Clock size={12} />
                        Sent Date
                      </div>
                    </th>
                    <th className="px-10 py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Ops</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {logsLoading ? (
                    [...Array(3)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={5} className="px-10 py-8"><div className="h-8 bg-slate-50 rounded-xl w-full" /></td>
                      </tr>
                    ))
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-10 py-20 text-center text-slate-400 italic font-medium">No broadcasts logged yet</td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const chMeta = CHANNEL_META[log.channel] || CHANNEL_META.whatsapp;
                      const rate = log.recipient_count > 0 ? Math.round((log.success_count / log.recipient_count) * 100) : 0;
                      const groupLabel = RECIPIENT_GROUPS.find(g => g.id === log.recipient_group)?.label || log.recipient_group;
                      
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-10 py-6">
                            <div className="flex items-center gap-3">
                              <div className={cn('p-2 rounded-lg border', chMeta.color)}>
                                <chMeta.icon size={16} />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-bold text-slate-900 tracking-tight">{chMeta.label}</span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{groupLabel}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-10 py-6">
                            <p className="text-xs text-slate-500 line-clamp-1 max-w-[200px]">{log.message_body}</p>
                          </td>
                          <td className="px-10 py-6">
                            <div className="flex items-center gap-4">
                              <div className="flex-1 min-w-[80px] h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className={cn("h-full transition-all", rate === 100 ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${rate}%` }} />
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className={cn("text-[9px] font-bold uppercase tracking-wider flex items-center gap-1", 
                                  rate === 100 ? "text-emerald-600" : (rate === 0 ? "text-rose-600" : "text-amber-600")
                                )}>
                                  {rate === 100 ? 'Delivered' : (rate === 0 ? <><XCircle size={10}/> Failed</> : 'Partial')}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400 tabular-nums">{log.success_count}/{log.recipient_count}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-10 py-6">
                            <span className="text-xs font-bold text-slate-500">
                              {new Date(log.sent_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>
                          <td className="px-10 py-6 text-right relative">
                            <button 
                              onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                              className="p-3 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all"
                            >
                              <MoreVertical size={20} />
                            </button>

                            {expandedId === log.id && (
                              <>
                                <div className="fixed inset-0 z-10" onClick={() => setExpandedId(null)} />
                                <div className="absolute right-10 top-16 w-48 bg-white rounded-[2rem] shadow-2xl border border-slate-100 py-3 z-20 animate-in fade-in zoom-in-95 duration-200 text-left">
                                  <button onClick={() => { setMessage(log.message_body); setExpandedId(null); }}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                    <RefreshCw size={16} />
                                    Reuse Message
                                  </button>
                                  {rate < 100 && (
                                    <button onClick={() => { 
                                      setRecipientGroup(log.recipient_group);
                                      setMessage(log.message_body);
                                      setExpandedId(null);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                      className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                      <Zap size={16} />
                                      Continue / Retry
                                    </button>
                                  )}
                                  <button onClick={() => { setExpandedId(null); }}
                                    className="w-full px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 hover:bg-blue-50 flex items-center gap-3 transition-colors">
                                    <BarChart2 size={16} />
                                    Full Metrics
                                  </button>
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CommunicationsPage;
