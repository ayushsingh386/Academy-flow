import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Check, Zap, Rocket, Crown, ArrowRight, Loader2, Star, 
  ShieldCheck, Globe, Users, Info, MessageCircle, Sparkles
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';

const PricingPage: React.FC = () => {
  const [loading, setLoading] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const { refreshAcademy } = useAuth();
  const { toast } = useToast();

  const handleSubscribe = async (planId: string) => {
    setLoading(planId);
    try {
      await fetchWithAuth('/academies/saas/subscribe', {
        method: 'POST',
        body: JSON.stringify({ 
          plan: planId,
          billing: billingCycle 
        })
      });
      toast(`Welcome to the ${planId.toUpperCase()} plan!`, 'success');
      await refreshAcademy();
      setTimeout(() => window.location.href = '/dashboard', 1500);
    } catch (err: any) {
      toast(err.message || 'Subscription failed', 'error');
    } finally {
      setLoading(null);
    }
  };

  const plans = [
    {
      id: 'free',
      name: 'Free',
      subtitle: 'For Small Academies',
      price: { monthly: 0, yearly: 0 },
      icon: <Zap className="text-slate-400" size={24} />,
      features: [
        'Up to 50 Students',
        '1 Coach/Admin Account',
        'Basic Lead Tracking',
        'Email Support',
        'Community Access'
      ],
      excluded: [
        'WhatsApp Notifications',
        'External Rating Sync',
        'Custom Domain',
        'White-label Branding'
      ],
      cta: 'Get Started',
      highlight: false,
      theme: 'slate'
    },
    {
      id: 'starter',
      name: 'Starter',
      subtitle: 'Most Popular',
      price: { monthly: 999, yearly: 799 },
      icon: <Rocket className="text-primary" size={24} />,
      features: [
        'Up to 200 Students',
        '5 Coaches/Staff',
        'WhatsApp Notifications (500/mo)',
        'External Rating Sync',
        'Email & Chat Support',
        'Interactive Syllabus'
      ],
      excluded: [
        'Custom Domain',
        'White-label Branding',
        'Priority Call Support'
      ],
      cta: 'Start 14-Day Trial',
      highlight: true,
      theme: 'primary'
    },
    {
      id: 'pro',
      name: 'Pro',
      subtitle: 'Scale Without Limits',
      price: { monthly: 1999, yearly: 1599 },
      icon: <Crown className="text-amber-400" size={24} />,
      features: [
        'Unlimited Students & Staff',
        'Unlimited WhatsApp Alerts',
        'Custom Domain Support',
        'White-label Branding',
        'Automated Invoice Generation',
        'Priority 24/7 Call Support',
        'Advanced Analytics'
      ],
      excluded: [],
      cta: 'Go Pro Now',
      highlight: false,
      theme: 'slate-dark'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 py-24 px-4 md:px-6 relative overflow-hidden font-sans">
      {/* Aesthetic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[120px] opacity-60 animate-pulse" />
        <div className="absolute top-[20%] -right-[10%] w-[30%] h-[30%] bg-secondary/5 rounded-full blur-[100px] opacity-60" />
        <div className="absolute bottom-[10%] left-[20%] w-[25%] h-[25%] bg-primary/5 rounded-full blur-[80px] opacity-40" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Header Section */}
        <div className="text-center mb-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-white border border-slate-200 text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-10 shadow-xl shadow-primary/5"
          >
            <Sparkles size={12} className="text-amber-500 fill-amber-500" /> 
            Limited Time Offer: 20% Off Yearly
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 100 }}
            className="text-5xl md:text-7xl font-black text-slate-900 mb-8 tracking-tighter leading-[0.9]"
          >
            Elevate Your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/60">Chess Academy</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-slate-500 text-xl max-w-2xl mx-auto font-medium leading-relaxed"
          >
            Professional management tools designed specifically for chess academies. 
            Scale your business while we handle the complexity.
          </motion.p>
        </div>

        {/* Billing Toggle */}
        <div className="flex flex-col items-center mb-20">
          <div className="bg-white p-2 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/20 flex items-center gap-2 relative">
            <motion.div 
              layout
              className="absolute h-[calc(100%-1rem)] bg-slate-900 rounded-[1.5rem] shadow-lg shadow-slate-900/20"
              initial={false}
              animate={{
                x: billingCycle === 'monthly' ? 0 : 120,
                width: billingCycle === 'monthly' ? 116 : 136
              }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            />
            <button 
              onClick={() => setBillingCycle('monthly')}
              className={`relative z-10 w-[116px] py-3 text-xs font-black uppercase tracking-widest transition-colors duration-300 ${billingCycle === 'monthly' ? 'text-white' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Monthly
            </button>
            <button 
              onClick={() => setBillingCycle('yearly')}
              className={`relative z-10 w-[136px] py-3 text-xs font-black uppercase tracking-widest transition-colors duration-300 flex items-center justify-center gap-2 ${billingCycle === 'yearly' ? 'text-white' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Yearly
              <span className={`px-2 py-0.5 rounded-md text-[8px] font-black tracking-normal ${billingCycle === 'yearly' ? 'bg-primary/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>-20%</span>
            </button>
          </div>
          <AnimatePresence>
            {billingCycle === 'yearly' && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="mt-4 flex items-center gap-2 text-emerald-600 font-bold text-xs"
              >
                <Zap size={14} className="fill-emerald-600" />
                Billed annually • Save ₹{plans[1].price.monthly * 12 - plans[1].price.yearly * 12} per year
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch mb-32 px-4 lg:px-0">
          {plans.map((plan, i) => (
            <motion.div 
              key={plan.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + (i * 0.1), type: "spring", stiffness: 50 }}
              whileHover={{ y: -10 }}
              className={`relative flex flex-col rounded-[3rem] p-12 transition-all duration-500 group ${
                plan.highlight 
                  ? "bg-white border-[3px] border-primary shadow-[0_40px_80px_-20px_rgba(var(--primary-rgb),0.15)] z-20" 
                  : plan.id === 'pro' 
                    ? "bg-slate-900 border-slate-800 text-white shadow-2xl z-10 overflow-hidden" 
                    : "bg-white border-slate-100 shadow-2xl hover:shadow-primary/5 hover:border-primary/20 z-10"
              }`}
            >
              {/* Highlight Effects for Dark Card */}
              {plan.id === 'pro' && (
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/20 rounded-full blur-[60px] pointer-events-none group-hover:bg-primary/30 transition-all duration-700" />
              )}

              {plan.highlight && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-white text-[10px] font-black uppercase tracking-[0.3em] px-8 py-3 rounded-full shadow-2xl shadow-primary/40 whitespace-nowrap">
                  Most Preferred
                </div>
              )}
              
              <div className="mb-12">
                <div className={`w-16 h-16 rounded-[1.5rem] mb-8 flex items-center justify-center shadow-lg transform transition-transform group-hover:rotate-6 ${plan.id === 'pro' ? 'bg-slate-800 shadow-slate-950/50' : 'bg-slate-50 shadow-slate-200/50'}`}>
                  {plan.id === 'pro' ? <Star className="text-amber-400 fill-amber-400" size={24} /> : plan.icon}
                </div>
                <h3 className={`text-3xl font-black tracking-tight mb-2 ${plan.id === 'pro' ? 'text-white' : 'text-slate-900'}`}>{plan.name}</h3>
                <p className={`text-[11px] font-black uppercase tracking-[0.25em] ${plan.highlight ? 'text-primary' : 'text-slate-400'}`}>{plan.subtitle}</p>
              </div>
              
              <div className="flex items-baseline gap-2 mb-12">
                <span className={`text-6xl font-black tracking-tighter ${plan.id === 'pro' ? 'text-white' : 'text-slate-900'}`}>
                  ₹{billingCycle === 'monthly' ? plan.price.monthly : plan.price.yearly}
                </span>
                <div className="flex flex-col">
                  <span className="text-slate-400 font-black text-sm uppercase tracking-widest">/mo</span>
                  {billingCycle === 'yearly' && plan.price.monthly > 0 && (
                    <span className="text-[10px] text-emerald-500 font-bold line-through">₹{plan.price.monthly}</span>
                  )}
                </div>
              </div>

              <div className="space-y-6 mb-12 flex-1">
                <p className={`text-[10px] font-black uppercase tracking-widest ${plan.id === 'pro' ? 'text-slate-500' : 'text-slate-400'}`}>What's Included</p>
                {plan.features.map((f, index) => (
                  <div key={index} className="flex items-start gap-4">
                    <div className={`mt-0.5 p-1 rounded-lg shadow-sm transition-colors ${plan.id === 'pro' ? 'bg-primary/20 text-primary' : 'bg-primary/5 text-primary'}`}>
                      <Check size={14} strokeWidth={4} />
                    </div>
                    <span className={`text-sm font-bold tracking-tight flex items-center gap-2 ${plan.id === 'pro' ? 'text-slate-300' : 'text-slate-600'}`}>
                      {f}
                      {f.includes('WhatsApp') && <Info size={12} className="text-slate-400 cursor-help" />}
                    </span>
                  </div>
                ))}
                {plan.excluded.length > 0 && (
                  <div className="pt-4 space-y-4 border-t border-slate-100/10">
                    {plan.excluded.map((f, index) => (
                      <div key={index} className="flex items-start gap-4 opacity-30 grayscale group-hover:opacity-40 transition-opacity">
                        <div className="mt-0.5 p-1 rounded-lg bg-slate-100 text-slate-400">
                          <Check size={14} strokeWidth={2} />
                        </div>
                        <span className={`text-sm font-bold tracking-tight ${plan.id === 'pro' ? 'text-slate-500' : 'text-slate-400'}`}>{f}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button 
                onClick={() => handleSubscribe(plan.id)}
                disabled={loading !== null}
                className={`w-full py-5 rounded-3xl font-black text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-3 transition-all active:scale-95 relative overflow-hidden shadow-2xl ${
                  plan.highlight 
                    ? "bg-primary text-white hover:opacity-90 shadow-primary/30" 
                    : plan.id === 'pro'
                      ? "bg-white text-slate-900 hover:bg-slate-100 shadow-white/10"
                      : "bg-slate-50 text-slate-900 hover:bg-slate-100 border border-slate-200/50 shadow-slate-200/10"
                }`}
              >
                {loading === plan.id ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    {plan.cta}
                    <ArrowRight size={18} className="group-hover:translate-x-1.5 transition-transform duration-300" />
                  </>
                )}
              </button>
            </motion.div>
          ))}
        </div>

        {/* Support Banner - Elevated */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="bg-white rounded-[3.5rem] border border-slate-100 p-12 md:p-16 flex flex-col lg:flex-row items-center justify-between gap-12 shadow-2xl shadow-slate-200/30 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] pointer-events-none" />
          
          <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
            <div className="w-24 h-24 bg-primary/10 rounded-[2rem] flex items-center justify-center text-primary shadow-xl shadow-primary/5">
              <MessageCircle size={40} className="fill-primary/20" />
            </div>
            <div className="text-center md:text-left">
              <h4 className="text-3xl font-black text-slate-900 tracking-tighter mb-3">Custom Enterprise Solutions</h4>
              <p className="text-slate-500 text-lg font-medium max-w-xl">
                For large-scale academies with unique requirements. 
                Get dedicated support, API access, and white-label mobile apps.
              </p>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto relative z-10">
            <button className="px-10 py-5 bg-slate-100 text-slate-900 rounded-[1.5rem] font-black text-xs uppercase tracking-widest hover:bg-slate-200 transition-all active:scale-95">
              Contact Sales
            </button>
            <button className="px-10 py-5 bg-slate-900 text-white rounded-[1.5rem] font-black text-xs uppercase tracking-widest shadow-2xl shadow-slate-900/20 hover:bg-slate-800 transition-all active:scale-95">
              Get A Quote
            </button>
          </div>
        </motion.div>

        {/* Footer Polish */}
        <div className="mt-32 text-center">
          <div className="flex flex-wrap justify-center gap-x-16 gap-y-8 mb-16 opacity-60">
             <div className="flex items-center gap-3">
               <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100"><ShieldCheck size={20} className="text-primary" /></div>
               <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Secure Payments</span>
             </div>
             <div className="flex items-center gap-3">
               <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100"><Globe size={20} className="text-primary" /></div>
               <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Global Infrastructure</span>
             </div>
             <div className="flex items-center gap-3">
               <div className="p-2 bg-white rounded-xl shadow-sm border border-slate-100"><Users size={20} className="text-primary" /></div>
               <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">24/7 Expert Support</span>
             </div>
          </div>
          
          <div className="h-px w-32 bg-gradient-to-r from-transparent via-slate-200 to-transparent mx-auto mb-12" />
          
          <p className="text-slate-400 text-[11px] font-black uppercase tracking-[0.3em] leading-loose">
            AcademyFlow is a product of <br />
            <span className="text-slate-900">Advanced Agentic Coding Systems Pvt. Ltd.</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default PricingPage;
