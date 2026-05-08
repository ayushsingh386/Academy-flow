import React, { useState, useEffect } from 'react';
import { 
  Users, 
  School, 
  TrendingUp, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownRight,
  Activity,
  AlertCircle,
  Clock
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import type { 
  SuperAdminStats, 
  SystemLog, 
  SuperAdminDashboardResponse 
} from '../../types/super-admin';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetchWithAuth<SuperAdminDashboardResponse>('/superadmin/dashboard');
        const logsData = await fetchWithAuth<SystemLog[]>('/superadmin/logs');
        setStats(data.stats);
        setLogs(logsData.slice(0, 5)); // Only show top 5 on dashboard
      } catch (err) {
        console.error('Failed to load superadmin data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const metricCards = [
    { label: 'Total Academies', value: stats?.totalAcademies, change: '+12%', icon: School, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Active Academies', value: stats?.activeAcademies, change: '+8%', icon: Activity, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Platform Students', value: stats?.totalStudents, change: '+24%', icon: Users, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Monthly Revenue', value: `$${stats?.mrr?.toLocaleString()}`, change: '+15%', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  ];

  if (loading) {
    return (
      <div className="animate-pulse space-y-8">
        <div className="grid grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-slate-200 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-3 gap-8">
          <div className="col-span-2 h-96 bg-slate-100 rounded-2xl" />
          <div className="h-96 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
        <div>
          <h1 className="text-sm font-bold text-slate-900 tracking-tight">Platform Overview</h1>
          <p className="text-[11px] text-slate-500 font-medium uppercase tracking-widest mt-0.5">Global performance metrics</p>
        </div>
        </div>
        <div className="flex items-center gap-4 bg-white p-2 rounded-xl border border-slate-100 shadow-sm">
          <div className="px-4 py-1 text-center border-r border-slate-100">
            <p className="text-[11px] uppercase font-black text-slate-400 tracking-wider">Conversion</p>
            <div className="flex items-center gap-1 justify-center">
              <p className="text-sm font-bold text-slate-900">{stats?.conversionRate}%</p>
              <TrendingUp className="w-3 h-3 text-green-500" />
            </div>
          </div>
          <div className="px-4 py-1 text-center border-r border-slate-100">
            <p className="text-[11px] uppercase font-black text-slate-400 tracking-wider">Churn</p>
            <div className="flex items-center gap-1 justify-center">
              <p className="text-sm font-bold text-slate-900">1.2%</p>
              <ArrowDownRight className="w-3 h-3 text-green-500" />
            </div>
          </div>
          <div className="px-4 py-1 text-center">
            <p className="text-[11px] uppercase font-black text-slate-400 tracking-wider">Active Trials</p>
            <p className="text-sm font-bold text-slate-900">{stats?.totalTrials}</p>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metricCards.map((metric) => (
          <div key={metric.label} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-300">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${metric.bg} ${metric.color}`}>
                <metric.icon className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1 text-[11px] font-black text-green-600 bg-green-50 px-2 py-1 rounded-full uppercase tracking-wider">
                <ArrowUpRight className="w-3 h-3" />
                {metric.change}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-wider">{metric.label}</p>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">{metric.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Main Stats Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Growth Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-sm font-bold text-slate-900">Academy Growth Trend</h3>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-indigo-500 rounded-full"></span>
              <span className="text-xs font-medium text-slate-500">Signups</span>
            </div>
          </div>
          <div className="h-64 flex items-end gap-2 px-2">
            {(stats?.academyGrowth || []).map((data, i) => (
              <div key={i} className="flex-1 group relative">
                <div 
                  className="bg-indigo-500/10 group-hover:bg-indigo-500/40 rounded-t-lg transition-all duration-300 cursor-pointer"
                  style={{ height: `${(data.count / (Math.max(...(stats?.academyGrowth || []).map(d => d.count)) || 1)) * 90 + 10}%` }}
                />
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                  {data.count} New Academies
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 px-2 text-xs font-medium text-slate-400 uppercase tracking-wider">
            {(stats?.academyGrowth || []).map((data) => (
              <span key={data.month}>{data.month}</span>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col">
          <h3 className="text-sm font-bold text-slate-900 mb-6">Recent Platform Events</h3>
          <div className="space-y-6 flex-1">
            {logs.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm italic">
                No recent system activity recorded.
              </div>
            ) : logs.map((log) => (
              <div key={log.id} className="flex gap-4 group">
                <div className={`p-2 h-fit rounded-lg ${
                  log.log_type?.includes('ERROR') ? 'bg-red-50 text-red-600' : 
                  log.log_type?.includes('SYSTEM') ? 'bg-indigo-50 text-indigo-600' :
                  'bg-slate-50 text-slate-600'
                }`}>
                  {log.log_type?.includes('ERROR') ? <AlertCircle className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate group-hover:text-clip group-hover:whitespace-normal transition-all">{log.message}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{log.log_type}</span>
                    <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span className="text-[10px] font-medium text-slate-400">{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button 
            onClick={() => window.location.href = '/super-admin/logs'}
            className="w-full mt-8 py-3 text-sm font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all duration-200 border border-slate-100"
          >
            Full Audit Trail
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
