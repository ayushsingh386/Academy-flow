import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  PieChart, 
  Download,
  Filter,
  Search,
  CheckCircle,
  Clock,
  MoreVertical,
  Loader2,
  Zap,
  IndianRupee
} from 'lucide-react';
import { fetchWithAuth } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import ManagePlanModal from '../../components/super-admin/ManagePlanModal';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const Billing: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({
    totalRevenue: 0,
    pendingInvoices: 0,
    activeSubscriptions: 0,
    revenueByMonth: []
  });
  const [academies, setAcademies] = useState<any[]>([]);
  const [selectedAcademy, setSelectedAcademy] = useState<any>(null);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [billingResponse, academyResponse] = await Promise.all([
        fetchWithAuth('/superadmin/billing'),
        fetchWithAuth('/superadmin/academies')
      ]);
      
      setStats({
        totalRevenue: billingResponse?.stats?.totalRevenue || 0,
        pendingInvoices: billingResponse?.stats?.pendingInvoices || 0,
        activeSubscriptions: billingResponse?.stats?.activeSubscriptions || 0,
        revenueByMonth: billingResponse?.revenueByMonth || []
      });
      setAcademies(academyResponse || []);
    } catch (err) {
      console.error('Failed to load billing data:', err);
      toast('Failed to load financial data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const revenueMetrics = [
    { label: 'Total Revenue', value: `₹${(stats?.totalRevenue || 0).toLocaleString()}`, icon: IndianRupee, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Active Subscriptions', value: (academies || []).filter(a => a.subscription_status === 'active').length, icon: CreditCard, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Pending Invoices', value: stats?.pendingInvoices || 0, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Academy Count', value: (academies || []).length, icon: PieChart, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[14px] font-bold text-slate-900 tracking-tight leading-none">Revenue & Billing</h1>
          <p className="text-[11px] text-slate-500 font-medium">Global subscription management and financial health</p>
        </div>
        <button className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-sm">
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {revenueMetrics.map((metric) => (
          <div key={metric.label} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-300">
            <div className={`p-3 w-fit rounded-xl ${metric.bg} ${metric.color} mb-4`}>
              <metric.icon className="w-6 h-6" />
            </div>
            <p className="text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-wider">{metric.label}</p>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">{metric.value}</h3>
          </div>
        ))}
      </div>

      {/* Revenue Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-[14px] font-bold text-slate-900 leading-none">Revenue Trend</h3>
            <p className="text-[11px] text-slate-500">Monthly platform subscription revenue</p>
          </div>
          <select className="bg-slate-50 border-none rounded-lg text-sm font-bold text-slate-600 px-3 py-1.5 focus:ring-2 focus:ring-indigo-500/20">
            <option>Last 12 Months</option>
            <option>Last 6 Months</option>
            <option>All Time</option>
          </select>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={stats?.revenueByMonth || []}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                dy={10}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickFormatter={(value) => `₹${value}`}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: 'none', 
                  borderRadius: '12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="revenue" 
                stroke="#4f46e5" 
                strokeWidth={3}
                fillOpacity={1} 
                fill="url(#colorRevenue)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subscription Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-bold text-slate-900 leading-none">Active Subscriptions</h3>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text"
                placeholder="Search by academy..."
                className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all">
              <Filter className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-visible">
          {/* Desktop View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Academy</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Current Plan</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Next Billing</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                      Loading billing records...
                    </td>
                  </tr>
                ) : academies.map((academy) => (
                  <tr key={academy.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-slate-900">{academy.academy_name}</div>
                      <div className="text-xs text-slate-500">{academy.owner?.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-slate-700 capitalize">{academy.subscription_plan || 'Pro Plan'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                        academy.subscription_status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                          : 'bg-amber-50 text-amber-700 border-amber-100'
                      }`}>
                        {academy.subscription_status === 'active' ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {academy.subscription_status || 'Trial'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 font-medium">
                      {new Date().toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => {
                            setSelectedAcademy(academy);
                            setShowPlanModal(true);
                          }}
                          className="px-3 py-1.5 text-[11px] font-black text-indigo-600 hover:bg-indigo-50 border border-indigo-100 rounded-lg transition-all uppercase tracking-wider"
                        >
                          Manage Plan
                        </button>
                        <button 
                          onClick={() => setOpenDropdown(openDropdown === academy.id ? null : academy.id)}
                          className={`p-2 rounded-lg transition-all ${openDropdown === academy.id ? 'bg-slate-100 text-slate-900 shadow-inner' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {openDropdown === academy.id && (
                          <div className="absolute right-6 top-12 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-[100] py-1.5 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                            <button 
                              onClick={() => {
                                toast('Payment history feature coming soon', 'info');
                                setOpenDropdown(null);
                              }}
                              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors uppercase tracking-wider"
                            >
                              <Clock size={14} /> View History
                            </button>
                            
                            <button 
                              onClick={() => {
                                toast('Downloading invoices...', 'success');
                                setOpenDropdown(null);
                              }}
                              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors uppercase tracking-wider"
                            >
                              <CreditCard size={14} /> Download Invoices
                            </button>

                            <div className="h-[1px] bg-slate-50 my-1" />
                            
                            <button 
                              onClick={() => {
                                setSelectedAcademy(academy);
                                setShowPlanModal(true);
                                setOpenDropdown(null);
                              }}
                              className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition-colors uppercase tracking-wider"
                            >
                              <Zap size={14} /> Update Plan
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile View */}
          <div className="md:hidden divide-y divide-slate-100">
            {loading ? (
              <div className="px-6 py-12 text-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                Loading billing records...
              </div>
            ) : academies.map((academy) => (
              <div key={academy.id} className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{academy.academy_name}</div>
                    <div className="text-[10px] text-slate-400 font-bold truncate max-w-[200px]">{academy.owner?.email}</div>
                  </div>
                  <div className="relative">
                    <button 
                      onClick={() => setOpenDropdown(openDropdown === academy.id ? null : academy.id)}
                      className={`p-2 rounded-lg transition-all ${openDropdown === academy.id ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:bg-slate-50'}`}
                    >
                      <MoreVertical className="w-5 h-5" />
                    </button>
                    {openDropdown === academy.id && (
                      <div className="absolute right-0 top-10 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-[100] py-1.5 overflow-hidden">
                        <button 
                          onClick={() => {
                            setSelectedAcademy(academy);
                            setShowPlanModal(true);
                            setOpenDropdown(null);
                          }}
                          className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition-colors uppercase tracking-wider"
                        >
                          <Zap size={14} /> Manage Plan
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Plan</p>
                    <p className="text-xs font-bold text-slate-700 capitalize">{academy.subscription_plan || 'Pro Plan'}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</p>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black border uppercase tracking-wider ${
                      academy.subscription_status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                        : 'bg-amber-50 text-amber-700 border-amber-100'
                    }`}>
                      {academy.subscription_status || 'Trial'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Next Billing: {new Date().toLocaleDateString()}</div>
                  <button 
                    onClick={() => {
                      setSelectedAcademy(academy);
                      setShowPlanModal(true);
                    }}
                    className="px-3 py-1.5 text-[10px] font-black text-indigo-600 bg-indigo-50 rounded-lg uppercase tracking-wider"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Manage Plan Modal */}
      {showPlanModal && selectedAcademy && (
        <ManagePlanModal
          isOpen={showPlanModal}
          onClose={() => {
            setShowPlanModal(false);
            setSelectedAcademy(null);
          }}
          academy={{
            id: selectedAcademy.id,
            academy_name: selectedAcademy.academy_name || 'Selected Academy',
            subscription_plan: selectedAcademy.subscription_plan || 'Starter',
            status: selectedAcademy.status || 'pending'
          }}
          onUpdate={loadData}
        />
      )}
    </div>
  );
};

export default Billing;
