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
  const [academies, setAcademies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [dashboardData, logsData, academiesData] = await Promise.all([
          fetchWithAuth<SuperAdminDashboardResponse>('/superadmin/dashboard'),
          fetchWithAuth<SystemLog[]>('/superadmin/logs'),
          fetchWithAuth<any[]>('/superadmin/academies')
        ]);
        setStats(dashboardData.stats);
        setLogs(logsData.slice(0, 5));
        setAcademies(academiesData.slice(0, 5));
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
        <div className="flex items-center gap-4 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm ring-4 ring-slate-50/50">
          <div className="px-6 py-1 text-center border-r border-slate-100">
            <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-0.5">Conversion</p>
            <div className="flex items-center gap-1.5 justify-center">
              <p className="text-sm font-bold text-slate-900">{stats?.conversionRate}%</p>
              <TrendingUp className="w-3.5 h-3.5 text-green-500" />
            </div>
          </div>
          <div className="px-6 py-1 text-center border-r border-slate-100">
            <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-0.5">Churn</p>
            <div className="flex items-center gap-1.5 justify-center">
              <p className="text-sm font-bold text-slate-900">1.2%</p>
              <ArrowDownRight className="w-3.5 h-3.5 text-green-500" />
            </div>
          </div>
          <div className="px-6 py-1 text-center">
            <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-0.5">Active Trials</p>
            <p className="text-sm font-bold text-indigo-600">{stats?.totalTrials}</p>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metricCards.map((metric) => (
          <div key={metric.label} className="group bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-2xl ${metric.bg} ${metric.color} group-hover:scale-110 transition-transform duration-500`}>
                <metric.icon className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1 text-[10px] font-black text-green-600 bg-green-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                <ArrowUpRight className="w-3 h-3" />
                {metric.change}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-widest">{metric.label}</p>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{metric.value}</h3>
            </div>
            {/* Subtle background decoration */}
            <div className={`absolute -right-4 -bottom-4 w-24 h-24 rounded-full ${metric.bg} opacity-[0.03] group-hover:scale-150 transition-transform duration-700`} />
          </div>
        ))}
      </div>

      {/* Main Stats Area */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Growth Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Academy Growth Trend</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">New signups per month</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full shadow-lg shadow-indigo-500/30"></span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Signups</span>
              </div>
            </div>
          </div>
          <div className="h-64 flex items-end gap-3 px-2">
            {(stats?.academyGrowth || []).map((data, i) => (
              <div key={i} className="flex-1 group relative">
                <div 
                  className="bg-indigo-500/10 group-hover:bg-indigo-600 rounded-2xl transition-all duration-500 cursor-pointer relative"
                  style={{ height: `${(data.count / (Math.max(...(stats?.academyGrowth || []).map(d => d.count)) || 1)) * 90 + 10}%` }}
                >
                  <div className="absolute top-0 inset-x-0 h-1/2 bg-white/20 rounded-t-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-xl opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap z-10 shadow-xl translate-y-2 group-hover:translate-y-0">
                  {data.count} New Academies
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-6 px-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
            {(stats?.academyGrowth || []).map((data) => (
              <span key={data.month}>{data.month}</span>
            ))}
          </div>
        </div>

        {/* Live Academies */}
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col hover:shadow-xl transition-all duration-500">
          <div className="mb-8">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Hubs</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Latest academy joinings</p>
          </div>
          <div className="space-y-6 flex-1">
            {academies.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-[11px] font-bold uppercase tracking-widest italic">
                No active academies.
              </div>
            ) : academies.map((academy) => (
              <div key={academy.id} className="flex items-center gap-4 group cursor-pointer" onClick={() => window.location.href = '/super-admin/academies'}>
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all">
                  <School size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate group-hover:text-indigo-600 transition-colors">{academy.academy_name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{academy.slug}</span>
                    <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                    <span className={`text-[9px] font-black uppercase tracking-widest ${
                      academy.status === 'approved' ? 'text-green-500' : 'text-amber-500'
                    }`}>{academy.status}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button 
            onClick={() => window.location.href = '/super-admin/academies'}
            className="w-full mt-10 py-3.5 text-[11px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 hover:bg-indigo-50/50 rounded-2xl transition-all duration-300 border border-slate-100 hover:border-indigo-100"
          >
            Manage All
          </button>
        </div>

        {/* Recent Activity */}
        <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col hover:shadow-xl transition-all duration-500">
          <div className="mb-8">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Platform Audit</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Real-time system events</p>
          </div>
          <div className="space-y-6 flex-1">
            {logs.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-[11px] font-bold uppercase tracking-widest italic">
                No system activity.
              </div>
            ) : logs.map((log) => (
              <div key={log.id} className="flex gap-4 group">
                <div className={`p-2.5 h-fit rounded-xl shadow-sm ${
                  log.log_type?.includes('ERROR') ? 'bg-red-50 text-red-600' : 
                  log.log_type?.includes('SYSTEM') ? 'bg-indigo-50 text-indigo-600' :
                  'bg-slate-50 text-slate-600'
                } group-hover:scale-110 transition-transform duration-300`}>
                  {log.log_type?.includes('ERROR') ? <AlertCircle size={16} /> : <Activity size={16} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 leading-snug truncate">{log.message}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md ${
                      log.log_type?.includes('ERROR') ? 'bg-red-100 text-red-700' : 
                      'bg-slate-100 text-slate-500'
                    }`}>{log.log_type}</span>
                    <span className="w-1 h-1 bg-slate-200 rounded-full"></span>
                    <div className="flex items-center gap-1 text-slate-400">
                      <Clock size={10} />
                      <span className="text-[10px] font-bold">{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <button 
            onClick={() => window.location.href = '/super-admin/logs'}
            className="w-full mt-10 py-3.5 text-[11px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 hover:bg-indigo-50/50 rounded-2xl transition-all duration-300 border border-slate-100 hover:border-indigo-100"
          >
            View Audit Trail
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
