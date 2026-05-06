import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Users, Calendar, CreditCard, BarChart2, Shield, 
  ChevronRight, Check, MessageSquare 
} from 'lucide-react';

const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  const fadeInUp = {
    initial: { opacity: 0, y: 60 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 }
  };

  const features = [
    { icon: <Users />, title: 'Student Management', desc: 'Track progress, attendance, and payments in one place.' },
    { icon: <Calendar />, title: 'Batch Scheduling', desc: 'Organize batches and extra sessions with ease.' },
    { icon: <CreditCard />, title: 'Fee Tracking', desc: 'Automated payment reminders and invoice generation.' },
    { icon: <BarChart2 />, title: 'Advanced Analytics', desc: 'Deep insights into your academy performance.' },
    { icon: <Shield />, title: 'Secure & Private', desc: 'Multi-tenant isolation and role-based access control.' },
    { icon: <MessageSquare />, title: 'Broadcast Messaging', desc: 'Communicate with groups via WhatsApp and Email.' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-100 font-sans overflow-x-hidden">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-200">
              AF
            </div>
            <span className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">
              AcademyFlow
            </span>
          </div>
          <div className="hidden md:flex items-center gap-10">
            <a href="#features" className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors">Features</a>
            <a href="#pricing" className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors">Pricing</a>
            <button 
              onClick={() => navigate('/login')}
              className="text-sm font-bold text-blue-600 px-6 py-2.5 rounded-full hover:bg-blue-50 transition-all"
            >
              Owner Login
            </button>
            <button 
              onClick={() => navigate('/signup')}
              className="text-sm font-bold bg-blue-600 text-white px-8 py-3 rounded-full hover:bg-blue-700 shadow-xl shadow-blue-200 transition-all active:scale-95"
            >
              Start Free Trial
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-24 px-6">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(45%_45%_at_50%_50%,#f0f7ff_0%,#ffffff_100%)]" />
        <div className="max-w-7xl mx-auto text-center">
          <motion.div {...fadeInUp}>
            <span className="inline-block px-4 py-1.5 bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-widest rounded-full mb-6 border border-blue-100">
              The #1 Choice for Academy Owners
            </span>
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-slate-900 mb-8 leading-[1.1]">
              Manage Your Academy <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 italic">Seamlessly.</span>
            </h1>
            <p className="text-xl text-slate-600 max-w-2xl mx-auto mb-12 leading-relaxed">
              Automate attendance, track fees, manage leads, and grow your student base with the most advanced CRM built specifically for modern academies.
            </p>
            <div className="flex flex-col md:flex-row items-center justify-center gap-6">
              <button 
                onClick={() => navigate('/signup')}
                className="group w-full md:w-auto bg-blue-600 text-white px-10 py-5 rounded-2xl font-bold text-lg hover:bg-blue-700 shadow-2xl shadow-blue-200 transition-all flex items-center justify-center gap-3 active:scale-95"
              >
                Get Started Now
                <ChevronRight className="group-hover:translate-x-1 transition-transform" />
              </button>
              <div className="flex items-center gap-4 text-slate-400">
                <div className="flex -space-x-3">
                  {[1,2,3].map(i => (
                    <div key={i} className="w-10 h-10 rounded-full border-2 border-white bg-slate-100" />
                  ))}
                </div>
                <span className="text-sm font-medium">Joined by 200+ academies</span>
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="mt-20 relative"
          >
            <div className="absolute -inset-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-[2.5rem] opacity-20 blur-2xl" />
            <div className="relative bg-white border border-slate-100 rounded-[2rem] shadow-2xl overflow-hidden aspect-video max-w-5xl mx-auto">
               <div className="absolute inset-0 bg-slate-50 flex items-center justify-center">
                  <div className="text-slate-300 flex flex-col items-center gap-4">
                    <BarChart2 size={64} strokeWidth={1} />
                    <span className="font-bold uppercase tracking-widest text-[10px]">Dashboard Preview</span>
                  </div>
               </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-32 px-6 bg-slate-50/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <h2 className="text-4xl font-bold tracking-tight mb-4">Everything You Need to Scale</h2>
            <p className="text-slate-500 max-w-xl mx-auto italic">Powerfully simple tools designed to save you 10+ hours every week.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((f, i) => (
              <motion.div 
                key={i}
                whileHover={{ y: -10 }}
                className="bg-white p-10 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
              >
                <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  {f.icon}
                </div>
                <h3 className="text-xl font-bold mb-3">{f.title}</h3>
                <p className="text-slate-500 leading-relaxed text-sm">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-32 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-20 items-center">
          <div>
            <span className="text-blue-600 font-bold uppercase tracking-widest text-[10px] mb-4 inline-block">Easy Onboarding</span>
            <h2 className="text-4xl font-bold tracking-tight mb-10 leading-[1.2]">How to Launch Your <br /> Digital Academy in Minutes</h2>
            <div className="space-y-12">
              {[
                { n: '01', t: 'Sign Up & Customize', d: 'Enter your academy details and branding. Set up levels and fees.' },
                { n: '02', t: 'Import Students', d: 'Bulk upload your existing student database in one click.' },
                { n: '03', t: 'Go Live!', d: 'Start tracking attendance, fees, and growth analytics immediately.' },
              ].map((s, i) => (
                <div key={i} className="flex gap-6">
                  <span className="text-3xl font-black text-slate-100">{s.n}</span>
                  <div>
                    <h4 className="font-bold mb-2">{s.t}</h4>
                    <p className="text-slate-500 text-sm">{s.d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-0 bg-blue-600 rounded-[3rem] rotate-3 opacity-5" />
            <div className="relative bg-white border border-slate-100 p-8 rounded-[3rem] shadow-xl">
               <div className="space-y-4">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className="h-12 bg-slate-50 rounded-xl flex items-center px-4 gap-3 animate-pulse">
                      <div className="w-6 h-6 bg-slate-200 rounded-full" />
                      <div className="h-2 bg-slate-200 rounded-full flex-1" />
                    </div>
                  ))}
               </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-32 px-6 bg-slate-900 text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-[600px] h-[600px] bg-blue-600/20 blur-[120px] rounded-full" />
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="text-center mb-20">
             <h2 className="text-4xl font-bold tracking-tight mb-4">Simple, Transparent Pricing</h2>
             <p className="text-slate-400">Scale your academy without breaking the bank.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Free Plan */}
            <div className="bg-slate-800/50 backdrop-blur-sm p-10 rounded-[2.5rem] border border-slate-700">
               <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 inline-block">Free Trial</span>
               <div className="text-4xl font-bold mb-6">$0 <span className="text-sm font-normal text-slate-400">/ 3 days</span></div>
               <ul className="space-y-4 mb-10">
                 {['Up to 5 Students', '2 Active Batches', 'Basic CRM Access', 'Mobile Friendly'].map((l, i) => (
                   <li key={i} className="flex items-center gap-3 text-sm text-slate-300">
                     <Check size={16} className="text-blue-500" /> {l}
                   </li>
                 ))}
               </ul>
               <button onClick={() => navigate('/signup')} className="w-full py-4 bg-white text-slate-900 rounded-2xl font-bold hover:bg-slate-100 transition-all">Start Trial</button>
            </div>

            {/* Pro Plan */}
            <div className="bg-blue-600 p-10 rounded-[2.5rem] border border-blue-400 shadow-2xl shadow-blue-500/20 scale-105">
               <span className="text-[10px] font-bold uppercase tracking-widest text-blue-100 mb-2 inline-block">Recommended</span>
               <div className="text-4xl font-bold mb-6">$29 <span className="text-sm font-normal text-blue-100">/ month</span></div>
               <ul className="space-y-4 mb-10">
                 {['Unlimited Students', 'Unlimited Batches', 'Fee Management', 'Advanced Analytics', 'WhatsApp Integration', '24/7 Support'].map((l, i) => (
                   <li key={i} className="flex items-center gap-3 text-sm text-white">
                     <Check size={16} className="text-white" /> {l}
                   </li>
                 ))}
               </ul>
               <button onClick={() => navigate('/signup')} className="w-full py-4 bg-white text-blue-600 rounded-2xl font-bold hover:bg-slate-50 transition-all">Go Pro</button>
            </div>

            {/* Enterprise Plan */}
            <div className="bg-slate-800/50 backdrop-blur-sm p-10 rounded-[2.5rem] border border-slate-700">
               <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 inline-block">Custom</span>
               <div className="text-4xl font-bold mb-6">$249 <span className="text-sm font-normal text-slate-400">/ year</span></div>
               <ul className="space-y-4 mb-10">
                 {['Everything in Pro', 'Yearly Discount', 'Priority Training', 'Custom Branding', 'API Access'].map((l, i) => (
                   <li key={i} className="flex items-center gap-3 text-sm text-slate-300">
                     <Check size={16} className="text-blue-500" /> {l}
                   </li>
                 ))}
               </ul>
               <button onClick={() => navigate('/signup')} className="w-full py-4 border border-slate-600 text-white rounded-2xl font-bold hover:bg-slate-700 transition-all">Contact Us</button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-20 px-6 border-t border-slate-100">
        <div className="max-w-7xl mx-auto flex flex-col md:row items-center justify-between gap-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">AF</div>
            <span className="font-bold">AcademyFlow</span>
          </div>
          <div className="flex gap-10 text-sm text-slate-500 font-medium">
            <a href="#" className="hover:text-blue-600">Privacy</a>
            <a href="#" className="hover:text-blue-600">Terms</a>
            <a href="#" className="hover:text-blue-600">Support</a>
          </div>
          <p className="text-slate-400 text-sm">© 2026 AcademyFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
