import React, { useState, useEffect } from 'react';
import { Check, Zap, Crown, Sparkles, TrendingUp, Users, MessageSquare, BarChart2, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import SwipeCheckout from '../components/SwipeCheckout';

interface PlanUsage {
  plan: string;
  planLabel: string;
  price_inr: number;
  status: string;
  limits: { leads: number | null; students: number | null; coaches: number | null; whatsapp: number };
  usage: { leads: number; students: number; coaches: number; whatsapp: number };
  features: { lichess: boolean; ai: string | boolean };
}

const PLANS = [
  {
    id: 'FREE',
    label: 'Free',
    price: 0,
    color: 'gray',
    icon: Sparkles,
    description: 'Special Promotion: All Features Included',
    limits: { leads: null, students: null, coaches: null, whatsapp: 10000 },
    features: ['Unlimited leads', 'Unlimited students', 'Unlimited coaches', '10,000 WhatsApp/month', 'Lichess rating sync', 'Full AI suite', 'Kanban pipeline'],
    missing: [],
  },
  {
    id: 'STARTER',
    label: 'Starter',
    price: 2000,
    color: 'blue',
    popular: true,
    icon: Zap,
    description: 'For growing academies',
    limits: { leads: 200, students: 100, coaches: 5, whatsapp: 500 },
    features: ['200 leads', '100 students', '5 coaches', '500 WhatsApp/month', 'Lichess rating sync', 'AI demo summaries', 'All Free features'],
    missing: ['Unlimited records', 'Full AI suite'],
  },
  {
    id: 'GROWTH',
    label: 'Growth',
    price: 5000,
    color: 'purple',
    icon: Crown,
    description: 'For established academies',
    limits: { leads: null, students: null, coaches: null, whatsapp: 2000 },
    features: ['Unlimited leads', 'Unlimited students', 'Unlimited coaches', '2,000 WhatsApp/month', 'Lichess + Chess.com sync', 'Full AI suite', 'Priority support'],
    missing: [],
  },
];

function UsageBar({ label, used, limit, color }: { label: string; used: number; limit: number | null; color: string }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isNearLimit = limit && pct >= 80;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs font-semibold">
        <span className="text-gray-600">{label}</span>
        <span className={isNearLimit ? 'text-orange-600' : 'text-gray-500'}>
          {used} / {limit ?? '∞'}
        </span>
      </div>
      {limit ? (
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-orange-400' : `bg-${color}-500`
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : (
        <div className="h-2 bg-emerald-100 rounded-full overflow-hidden">
          <div className="h-full w-full bg-emerald-400 rounded-full" />
        </div>
      )}
    </div>
  );
}

const SubscriptionPage: React.FC = () => {
  const { academy } = useAuth();
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly');

  const loadData = () => {
    fetchWithAuth('/subscription/current')
      .then(setUsage).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const currentPlan = usage?.plan || 'FREE';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20 p-6 lg:p-10">
      {/* Header */}
      <div className="max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm relative overflow-hidden mb-8">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl" />
        <div className="relative">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <Sparkles className="text-blue-600" size={24} />
            Subscription
          </h1>
          <p className="text-[11px] font-medium text-slate-400 mt-1 ml-9">
            Manage your plan for <strong>{academy?.academy_name || 'your academy'}</strong>
          </p>
        </div>
          {/* Billing toggle */}
          <div className="flex items-center gap-3 p-1 bg-white border border-gray-200 rounded-2xl">
            {(['monthly', 'annual'] as const).map(p => (
              <button key={p} onClick={() => setBillingPeriod(p)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  billingPeriod === p ? 'bg-slate-900 text-white' : 'text-gray-500 hover:text-gray-800'
                }`}>
                {p === 'monthly' ? 'Monthly' : 'Annual (20% off)'}
              </button>
            ))}
          </div>
        </div>

        {/* Current Usage */}
        {!loading && usage && (
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 mb-10">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-bold text-gray-900 text-lg">Current Usage</h2>
                <p className="text-sm text-gray-500">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    currentPlan === 'FREE' ? 'bg-gray-100 text-gray-600' :
                    currentPlan === 'STARTER' ? 'bg-blue-100 text-blue-700' :
                    'bg-purple-100 text-purple-700'
                  }`}>
                    {PLANS.find(p => p.id === currentPlan)?.icon && (
                      React.createElement(PLANS.find(p => p.id === currentPlan)!.icon, { size: 11 })
                    )}
                    {usage.planLabel} Plan
                  </span>
                </p>
              </div>
              {usage.features.lichess && (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100">
                  <TrendingUp size={12} /> Lichess Sync Active
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <UsageBar label="Leads" used={usage.usage.leads} limit={usage.limits.leads} color="blue" />
              <UsageBar label="Students" used={usage.usage.students} limit={usage.limits.students} color="emerald" />
              <UsageBar label="Coaches" used={usage.usage.coaches} limit={usage.limits.coaches} color="purple" />
              <UsageBar label="WhatsApp/mo" used={usage.usage.whatsapp} limit={usage.limits.whatsapp} color="orange" />
            </div>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-gray-400 mb-10"><Loader2 className="animate-spin" size={16} /> Loading plan info...</div>
        )}

        {/* Plan Cards */}
        <div className="grid md:grid-cols-3 gap-6">
          {PLANS.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            const isUpgrade = ['FREE', 'STARTER', 'GROWTH'].indexOf(plan.id) > ['FREE', 'STARTER', 'GROWTH'].indexOf(currentPlan);
            const Icon = plan.icon;

            return (
              <div
                key={plan.id}
                className={`relative bg-white rounded-3xl border-2 p-6 transition-all ${
                  plan.popular
                    ? 'border-blue-400 shadow-2xl shadow-blue-100 scale-[1.02]'
                    : isCurrent
                    ? 'border-emerald-300 shadow-lg shadow-emerald-50'
                    : 'border-gray-100 shadow-sm hover:shadow-md hover:border-gray-200'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold rounded-full uppercase tracking-widest shadow-lg">
                    Most Popular
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-emerald-500 text-white text-xs font-bold rounded-full uppercase tracking-widest shadow-lg">
                    Current Plan
                  </div>
                )}

                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${
                  plan.id === 'FREE' ? 'bg-gray-100' :
                  plan.id === 'STARTER' ? 'bg-blue-100' : 'bg-purple-100'
                }`}>
                  <Icon size={22} className={
                    plan.id === 'FREE' ? 'text-gray-600' :
                    plan.id === 'STARTER' ? 'text-blue-600' : 'text-purple-600'
                  } />
                </div>

                <h3 className="text-xl font-bold text-gray-900">{plan.label}</h3>
                <p className="text-sm text-gray-500 mb-4">{plan.description}</p>

                <div className="mb-6">
                  {plan.price === 0 ? (
                    <p className="text-4xl font-bold text-gray-900">Free</p>
                  ) : (
                    <div className="flex items-end gap-1">
                      <span className="text-gray-500 text-lg font-bold">₹</span>
                      <span className="text-4xl font-bold text-gray-900">{plan.price.toLocaleString()}</span>
                      <span className="text-gray-400 text-sm mb-1.5">/month</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 mb-6">
                  {plan.features.map(f => (
                    <div key={f} className="flex items-center gap-2 text-sm">
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        plan.id === 'STARTER' ? 'bg-blue-100' : plan.id === 'GROWTH' ? 'bg-purple-100' : 'bg-gray-100'
                      }`}>
                        <Check size={10} className={
                          plan.id === 'STARTER' ? 'text-blue-600' : plan.id === 'GROWTH' ? 'text-purple-600' : 'text-gray-600'
                        } />
                      </div>
                      <span className="text-gray-700 font-medium">{f}</span>
                    </div>
                  ))}
                  {plan.missing.map(f => (
                    <div key={f} className="flex items-center gap-2 text-sm opacity-40">
                      <div className="w-4 h-4 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                        <div className="w-1.5 h-0.5 bg-gray-400 rounded-full" />
                      </div>
                      <span className="text-gray-500 line-through">{f}</span>
                    </div>
                  ))}
                </div>

                {/* Upgrade Button or Razorpay Checkout */}
                {isCurrent ? (
                  <div className="w-full py-3 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-2xl font-bold text-sm flex items-center justify-center gap-2">
                    <Check size={14} /> Active Plan
                  </div>
                ) : isUpgrade && plan.id !== 'FREE' ? (
                  <SwipeCheckout
                    plan={plan.id as 'STARTER' | 'GROWTH'}
                    planLabel={plan.label}
                    priceInr={plan.price}
                    billingPeriod={billingPeriod}
                  />
                ) : (
                  <div className="w-full py-3 bg-gray-50 text-gray-400 border border-gray-200 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-default">
                    {plan.id === 'FREE' ? 'Free Plan' : 'Downgrade'}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Feature comparison table */}
        <div className="mt-10 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <h2 className="font-bold text-gray-900 text-lg">Feature Comparison</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-6 text-gray-400 font-bold uppercase text-xs tracking-wider">Feature</th>
                  <th className="text-center py-3 px-4 text-gray-600 font-bold">Free</th>
                  <th className="text-center py-3 px-4 text-blue-600 font-bold">Starter</th>
                  <th className="text-center py-3 px-4 text-purple-600 font-bold">Growth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {[
                  { label: 'Leads', icon: Users, vals: ['∞', '200', '∞'] },
                  { label: 'Students', icon: Users, vals: ['∞', '100', '∞'] },
                  { label: 'Coaches', icon: Users, vals: ['∞', '5', '∞'] },
                  { label: 'WhatsApp Messages/mo', icon: MessageSquare, vals: ['10,000', '500', '2,000'] },
                  { label: 'Lichess Rating Sync', icon: TrendingUp, vals: [true, true, true] },
                  { label: 'AI Demo Summarizer', icon: Sparkles, vals: [true, true, true] },
                  { label: 'Full AI Suite', icon: Sparkles, vals: [true, false, true] },
                  { label: 'Analytics Dashboard', icon: BarChart2, vals: [true, true, true] },
                ].map(row => (
                  <tr key={row.label} className="hover:bg-gray-50/50">
                    <td className="py-4 px-6 text-gray-700 font-medium flex items-center gap-2">
                      <row.icon size={14} className="text-gray-400" /> {row.label}
                    </td>
                    {row.vals.map((v, i) => (
                      <td key={i} className="py-4 px-4 text-center">
                        {typeof v === 'boolean' ? (
                          v ? <Check size={16} className="mx-auto text-emerald-500" /> : <span className="text-gray-200 font-bold">—</span>
                        ) : (
                          <span className="font-bold text-gray-700">{v}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6 pb-4">
          Plans are billed monthly. Upgrade takes effect immediately. Contact us for annual discounts.
        </p>
      </div>
    </div>
  );
};

export default SubscriptionPage;
