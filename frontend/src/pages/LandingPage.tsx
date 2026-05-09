import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Users, Calendar, CreditCard, BarChart2, Shield, ShieldCheck,
  ChevronRight, Check, MessageSquare, Sparkles as SparklesIcon, Zap,
  LayoutDashboard, Magnet, Layers, UserCheck, 
  IndianRupee, BookOpen,
  TrendingUp, Clock, RefreshCw, Trophy
} from 'lucide-react';

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const }
  };

  const staggerContainer = {
    initial: {},
    whileInView: {
      transition: {
        staggerChildren: 0.1
      }
    },
    viewport: { once: true }
  };

  const features = [
    { icon: <Users size={24} />, title: 'Student Management', desc: 'Track progress, attendance, and payments in one place.' },
    { icon: <Calendar size={24} />, title: 'Batch Scheduling', desc: 'Organize batches and extra sessions with ease.' },
    { icon: <CreditCard size={24} />, title: 'Fee Tracking', desc: 'Automated payment reminders and invoice generation.' },
    { icon: <BarChart2 size={24} />, title: 'Advanced Analytics', desc: 'Deep insights into your academy performance.' },
    { icon: <ShieldCheck size={24} />, title: 'Secure & Private', desc: 'Multi-tenant isolation and role-based access control.' },
    { icon: <MessageSquare size={24} />, title: 'Broadcast Messaging', desc: 'Communicate with groups via WhatsApp and Email.' },
  ];
 
  const FloatingWidget: React.FC<{ children: React.ReactNode; delay?: number; className?: string; yOffset?: number }> = ({ children, delay = 0, className = "", yOffset = 100 }) => {
    const { scrollYProgress: widgetProgress } = useScroll();
    const y = useTransform(widgetProgress, [0, 1], [0, yOffset]);
 
    return (
      <motion.div 
        style={{ y }}
        initial={{ opacity: 0, scale: 0.8 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay, duration: 1, ease: [0.16, 1, 0.3, 1] as const }}
        className={className}
      >
        {children}
      </motion.div>
    );
  };

  return (
    <div className="antigravity-theme">
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-slate-900 origin-left z-[100]"
        style={{ scaleX: smoothProgress }}
      />
      
      <div className={`min-h-screen bg-white text-slate-900 selection:bg-slate-200 font-sans overflow-x-hidden relative transition-opacity duration-1000 ${mounted ? 'opacity-100' : 'opacity-0'}`}>
        {/* Background Decorations */}
        <div className="digital-dust pointer-events-none" />
        <div className="halo-glow-blue -top-40 -left-40 opacity-20 pointer-events-none z-0" />
        <div className="halo-glow-purple -bottom-40 -right-40 opacity-20 pointer-events-none z-0" />

        {/* Navbar */}
        <nav className="glass-nav px-6">
          <div className="max-w-7xl mx-auto h-20 flex items-center justify-between">
            <div className="flex items-center py-4">
              <img src="/logo.png" alt="AcademyFlow" className="h-32 w-auto mix-blend-multiply scale-[2] origin-left" />
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors">Features</a>
              <a href="#pricing" className="text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors">Pricing</a>
              <button 
                onClick={() => navigate('/login')}
                className="text-sm font-bold text-slate-900 px-4 py-2 hover:bg-slate-50 rounded-full transition-all"
              >
                Sign In
              </button>
              <button 
                onClick={() => navigate('/signup')}
                className="pill-button bg-slate-900 text-white shadow-xl shadow-black/5 hover:bg-black"
              >
                Start Free Trial
              </button>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="relative pt-32 pb-24 px-6 overflow-hidden">
          {/* Decorative background elements */}
          <div className="absolute inset-0 pointer-events-none">
            <motion.div 
              animate={{ 
                y: [0, -20, 0],
                opacity: [0.1, 0.2, 0.1]
              }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-1/4 -left-20 w-96 h-96 bg-slate-100 rounded-full blur-[120px]" 
            />
            <motion.div 
              animate={{ 
                y: [0, 20, 0],
                opacity: [0.1, 0.2, 0.1]
              }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="absolute bottom-1/4 -right-20 w-96 h-96 bg-slate-100 rounded-full blur-[120px]" 
            />
          </div>

          <div className="max-w-7xl mx-auto text-center relative z-10">
            <motion.div 
              initial="initial"
              whileInView="whileInView"
              viewport={{ once: true }}
              variants={staggerContainer}
            >
              <motion.span 
                variants={fadeInUp}
                className="inline-block px-4 py-1.5 bg-slate-100 text-slate-900 text-[11px] font-bold uppercase tracking-[0.2em] rounded-full mb-8 border border-slate-200"
              >
                The Elite Academy Operating System
              </motion.span>
              <motion.h1 
                variants={fadeInUp}
                className="max-w-4xl mx-auto mb-8 text-slate-900"
              >
                Management <span className="italic font-medium">Redefined.</span>
              </motion.h1>
              <motion.p 
                variants={fadeInUp}
                className="max-w-2xl mx-auto mb-12 text-slate-500"
              >
                Automate your workflow, scale your students, and lead with precision using the premium management suite built for high-performance schools.
              </motion.p>
              <motion.div 
                variants={fadeInUp}
                className="flex flex-col md:flex-row items-center justify-center gap-6 mb-20"
              >
                <button 
                  onClick={() => navigate('/signup')}
                  className="group pill-button bg-slate-900 text-white text-lg px-10 py-5 flex items-center justify-center gap-3 shadow-2xl shadow-black/10 hover:shadow-black/20 hover:scale-105 transition-all duration-500"
                >
                  Launch Your Academy
                  <ChevronRight className="group-hover:translate-x-1 transition-transform" />
                </button>
                <div className="flex items-center gap-4 text-slate-400">
                  <div className="flex -space-x-3">
                    {[1,2,3].map(i => (
                      <motion.div 
                        key={i} 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.5 + i * 0.1 }}
                        className="w-10 h-10 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center overflow-hidden"
                      >
                        <div className="w-full h-full bg-slate-200" />
                      </motion.div>
                    ))}
                  </div>
                  <span className="text-sm font-semibold tracking-tight">Trusted by 200+ Global Academies</span>
                </div>
              </motion.div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2, duration: 1, ease: [0.16, 1, 0.3, 1] as const }}
              className="mt-20 relative max-w-6xl mx-auto group"
            >
              {/* Glow Effects */}
              <div className="absolute -inset-10 bg-blue-500/20 rounded-[4rem] blur-[100px] opacity-20 group-hover:opacity-30 transition-opacity duration-1000" />
              <div className="absolute -inset-10 bg-blue-400/20 rounded-[4rem] blur-[100px] opacity-10 group-hover:opacity-20 transition-opacity duration-1000 delay-500" />
              
              <div className="relative bg-white border border-secondary rounded-[3rem] shadow-[0_48px_96px_-24px_rgba(0,0,0,0.12)] overflow-hidden">
                 <div className="aspect-[16/10] bg-slate-50 relative overflow-hidden flex flex-col">
                    {/* Browser Header */}
                    <div className="h-14 bg-white border-b border-slate-100 flex items-center px-8 justify-between relative z-30 shrink-0">
                      <div className="flex gap-2">
                        <div className="w-3 h-3 rounded-full bg-slate-200" />
                        <div className="w-3 h-3 rounded-full bg-slate-200" />
                        <div className="w-3 h-3 rounded-full bg-slate-200" />
                      </div>
                      <div className="bg-slate-100 rounded-full px-6 py-1.5 flex items-center gap-2">
                        <Shield size={12} className="text-slate-400" />
                        <span className="text-[11px] font-bold text-slate-400 tracking-tight">academyflow.io/dashboard</span>
                      </div>
                      <div className="flex gap-4">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] font-bold">JD</div>
                      </div>
                    </div>

                    <div className="flex flex-1">
                      {/* Realistic Sidebar */}
                      <div className="w-64 bg-white border-r border-slate-100 p-6 flex flex-col gap-6 shrink-0 relative z-20">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground text-sm font-bold shadow-lg shadow-primary/20">AF</div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">Imperial Academy</div>
                            <div className="text-[10px] font-medium text-slate-400">Pro Plan</div>
                          </div>
                        </div>
                        
                        <div className="space-y-6">
                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Overview</p>
                            <div className="space-y-1">
                              <div className="flex items-center gap-3 p-2 bg-primary/5 text-primary rounded-xl border border-primary/10">
                                <LayoutDashboard size={14} />
                                <span className="text-xs font-bold">Dashboard</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">CRM</p>
                            <div className="space-y-1 text-slate-500">
                              {[
                                { icon: Magnet, label: 'Inquiries' },
                                { icon: Users, label: 'Students' },
                                { icon: Layers, label: 'Batches' }
                              ].map((item, idx) => (
                                <div key={idx} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer">
                                  <item.icon size={14} />
                                  <span className="text-xs font-semibold">{item.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Staff</p>
                            <div className="space-y-1 text-slate-500">
                              {[
                                { icon: UserCheck, label: 'Coaches' },
                                { icon: Clock, label: 'Attendance' },
                                { icon: CreditCard, label: 'Payments' }
                              ].map((item, idx) => (
                                <div key={idx} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer">
                                  <item.icon size={14} />
                                  <span className="text-xs font-semibold">{item.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Main Dashboard Content */}
                      <div className="flex-1 p-8 bg-slate-50/50">
                        <div className="flex items-center justify-between mb-8">
                          <div>
                            <div className="flex items-center gap-3">
                              <LayoutDashboard className="text-primary" size={20} />
                              <h2 className="text-lg font-bold text-slate-900 tracking-tight">Command Center</h2>
                            </div>
                            <p className="text-[11px] font-medium text-slate-400 mt-1 uppercase tracking-wider">Live Academy Metrics</p>
                          </div>
                          <div className="flex gap-3">
                            <div className="h-10 px-4 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">Global Filter</div>
                            <button className="h-10 px-4 bg-primary rounded-xl flex items-center justify-center text-[10px] font-bold text-white uppercase tracking-widest shadow-lg shadow-primary/20">Add Lead</button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
                           {[
                             { label: 'Total Leads', value: '142', icon: Magnet, color: 'text-blue-500', bg: 'bg-blue-50' },
                             { label: 'Enrolled Students', value: '86', icon: Users, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                             { label: 'Monthly Revenue', value: '₹4.2L', icon: IndianRupee, color: 'text-amber-500', bg: 'bg-amber-50' }
                           ].map((stat, i) => (
                             <motion.div 
                               key={i}
                               initial={{ opacity: 0, y: 20 }}
                               animate={{ opacity: 1, y: 0 }}
                               transition={{ delay: 1 + (i * 0.1) }}
                               className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm"
                             >
                               <div className="flex justify-between items-start mb-4">
                                  <div className={`p-2 rounded-lg ${stat.bg} ${stat.color}`}>
                                    <stat.icon size={16} />
                                  </div>
                                  <div className="h-4 px-2 bg-emerald-50 text-emerald-500 text-[9px] font-bold rounded flex items-center justify-center">+12%</div>
                               </div>
                               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                               <p className="text-xl font-bold text-slate-900 mt-1">{stat.value}</p>
                             </motion.div>
                           ))}
                        </div>

                        <div className="grid grid-cols-3 gap-6">
                           <div className="col-span-2 space-y-6">
                              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-64 relative overflow-hidden">
                                 <div className="flex justify-between items-start mb-6">
                                    <div>
                                      <h4 className="text-sm font-bold text-slate-900">Revenue Growth</h4>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Financial Performance</p>
                                    </div>
                                    <div className="flex gap-2">
                                      <div className="flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                                        <span className="text-[9px] font-bold text-slate-400">Target</span>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                        <span className="text-[9px] font-bold text-slate-400">Actual</span>
                                      </div>
                                    </div>
                                 </div>
                                 <div className="flex items-end gap-3 h-32 absolute bottom-6 left-6 right-6">
                                    {[40, 60, 45, 90, 55, 80, 40, 100, 70, 85, 50, 75, 60, 95].map((h, i) => (
                                      <motion.div 
                                        key={i}
                                        initial={{ height: 0 }}
                                        animate={{ height: `${h}%` }}
                                        transition={{ delay: 1.5 + (i * 0.05), duration: 1 }}
                                        className={`flex-1 rounded-t-sm ${i % 2 === 0 ? 'bg-primary/20' : 'bg-emerald-500/20'}`}
                                      />
                                    ))}
                                 </div>
                              </div>

                              <div className="grid grid-cols-2 gap-6">
                                 <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm h-40">
                                    <div className="flex items-center gap-3 mb-4">
                                      <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500"><Clock size={14} /></div>
                                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-tight">Today's Tasks</h4>
                                    </div>
                                    <div className="space-y-3">
                                      {[
                                        { label: 'Call Ananya (Inquiry)', time: '14:00' },
                                        { label: 'Follow up Rahul', time: '16:30' }
                                      ].map((item, i) => (
                                        <div key={i} className="flex items-center justify-between gap-3">
                                          <div className="flex items-center gap-2 overflow-hidden">
                                            <div className="w-1 h-1 rounded-full bg-slate-400 shrink-0" />
                                            <span className="text-[10px] font-bold text-slate-500 truncate">{item.label}</span>
                                          </div>
                                          <span className="text-[9px] font-bold text-slate-300">{item.time}</span>
                                        </div>
                                      ))}
                                    </div>
                                 </div>
                                 <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm h-40">
                                    <div className="flex items-center gap-3 mb-4">
                                      <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500"><Shield size={14} /></div>
                                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-tight">System Health</h4>
                                    </div>
                                    <div className="space-y-4">
                                      {[
                                        { label: 'Database Isolation', status: 'Secure' },
                                        { label: 'API Endpoints', status: 'Optimal' }
                                      ].map((item, i) => (
                                        <div key={i} className="flex items-center justify-between">
                                          <span className="text-[10px] font-bold text-slate-400">{item.label}</span>
                                          <span className="text-[9px] font-bold text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full">{item.status}</span>
                                        </div>
                                      ))}
                                    </div>
                                 </div>
                              </div>
                           </div>

                           <div className="col-span-1">
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 1.2, duration: 0.8 }}
                                className="bg-slate-900 rounded-[2.5rem] p-6 text-white h-full relative overflow-hidden shadow-2xl"
                              >
                                 <div className="absolute top-0 right-0 p-6 opacity-10"><SparklesIcon size={80} /></div>
                                 <div className="relative z-10">
                                    <div className="flex items-center gap-3 mb-6">
                                      <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                                        <SparklesIcon size={18} className="animate-pulse" />
                                      </div>
                                      <div>
                                        <p className="text-[8px] font-bold text-blue-400 uppercase tracking-widest">AI Engine</p>
                                        <p className="text-xs font-bold italic">Smart Copilot</p>
                                      </div>
                                    </div>
                                    
                                    <div className="space-y-3">
                                       {[
                                         { icon: TrendingUp, label: 'Who to call?', sub: 'Prioritize high-interest parents' },
                                         { icon: BookOpen, label: 'Lesson Planner', sub: 'Generate curriculum targets' },
                                         { icon: MessageSquare, label: 'Draft Feedback', sub: 'AI messages for parents' },
                                         { icon: CreditCard, label: 'Revenue Sync', sub: 'Check subscription health' }
                                       ].map((item, i) => (
                                         <div key={i} className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/[0.05] rounded-xl">
                                            <div className="flex items-center gap-4">
                                              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white/70">
                                                <item.icon size={14} />
                                              </div>
                                              <div>
                                                 <p className="text-[11px] font-bold uppercase tracking-tight">{item.label}</p>
                                                 <p className="text-[9px] text-slate-500 font-medium mt-0.5">{item.sub}</p>
                                              </div>
                                            </div>
                                            <ChevronRight size={12} className="text-white/20" />
                                         </div>
                                       ))}
                                    </div>
                                 </div>
                              </motion.div>
                           </div>
                        </div>
                      </div>
                    </div>

                    {/* Gradient Overlay for high-end feel */}
                    <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-blue-500/5 to-transparent z-40" />
                 </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Dashboard Preview Section */}
        <section className="relative py-32 px-6 overflow-hidden bg-slate-50/50">
          <div className="max-w-7xl mx-auto" ref={containerRef}>
            <motion.div 
              initial="initial"
              whileInView="whileInView"
              viewport={{ once: true }}
              variants={staggerContainer}
              className="text-center mb-24"
            >
              <motion.span 
                variants={fadeInUp}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 border border-slate-200 text-slate-900 text-[11px] font-bold uppercase tracking-widest mb-8"
              >
                <Zap size={14} /> The Platform in Action
              </motion.span>
              <motion.h2 
                variants={fadeInUp}
                className="text-5xl md:text-7xl font-bold text-slate-900 mb-8 tracking-tight"
              >
                One Command Center. <span className="text-slate-900 italic font-serif">Absolute Control.</span>
              </motion.h2>
              <motion.p 
                variants={fadeInUp}
                className="text-xl text-slate-500 max-w-3xl mx-auto font-medium"
              >
                A single pane of glass for your entire academy. Real-time metrics, automated workflows, and student tracking in a high-fidelity interface.
              </motion.p>
            </motion.div>

            <div className="relative" style={{ perspective: '1200px' }}>
              {/* Main Window with Smooth Entrance */}
              <motion.div 
                initial={{ opacity: 0, y: 40, scale: 0.95 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                className="relative rounded-[3rem] border border-slate-200 bg-white shadow-[0_64px_128px_-32px_rgba(0,0,0,0.15)] overflow-hidden z-10 transform-gpu"
              >
                <div className="h-12 bg-slate-50 border-b border-slate-100 flex items-center px-6 gap-2">
                  <div className="w-3 h-3 rounded-full bg-slate-200" />
                  <div className="w-3 h-3 rounded-full bg-slate-200" />
                  <div className="w-3 h-3 rounded-full bg-slate-200" />
                </div>
                
                <div className="p-8 sm:p-12 relative z-10 bg-white">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    {/* Real Settings Mockup */}
                    <div className="lg:col-span-8 space-y-10">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Platform Configuration</h3>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Configure your digital ecosystem</p>
                        </div>
                        <div className="flex gap-2">
                          <div className="px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-[9px] font-bold text-slate-400 uppercase tracking-tight">System v4.2</div>
                          <div className="px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-lg text-[9px] font-bold text-primary uppercase tracking-tight">Live Console</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Branding & UI */}
                        <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-6">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 text-slate-900 font-bold">
                              <Layers size={16} className="text-primary" />
                              <span className="text-xs uppercase tracking-wider">Visual Identity</span>
                            </div>
                            <span className="text-[9px] font-bold text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full">Synchronized</span>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase mb-2">Primary Brand Color</p>
                              <div className="flex gap-2">
                                <div className="w-8 h-8 rounded-xl bg-blue-600 border-2 border-white shadow-sm ring-2 ring-blue-600/20" />
                                <div className="w-8 h-8 rounded-xl bg-indigo-500 border-2 border-white shadow-sm" />
                                <div className="w-8 h-8 rounded-xl bg-emerald-500 border-2 border-white shadow-sm" />
                                <div className="w-8 h-8 rounded-xl bg-rose-500 border-2 border-white shadow-sm" />
                              </div>
                            </div>
                            <div className="pt-2">
                              <p className="text-[9px] font-bold text-slate-400 uppercase mb-2">Display Name</p>
                              <div className="h-10 bg-white border border-slate-200 rounded-xl px-4 flex items-center text-xs font-bold text-slate-600 shadow-sm">
                                Imperial Chess Academy
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Enrollment Rules */}
                        <div className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 space-y-5">
                          <div className="flex items-center gap-3 text-slate-900 font-bold mb-2">
                            <UserCheck size={16} className="text-emerald-500" />
                            <span className="text-xs uppercase tracking-wider">Operational Logic</span>
                          </div>
                          
                          <div className="space-y-2.5">
                            {[
                              { label: 'Auto-verify Enrollment', active: true },
                              { label: 'WhatsApp Automations', active: true },
                              { label: 'Tournament Engine', active: false },
                              { label: 'Database Sharding', active: true }
                            ].map((s, i) => (
                              <div key={i} className="flex items-center justify-between p-3 bg-white rounded-xl shadow-sm border border-slate-100/50 group hover:border-indigo-100 transition-colors">
                                <span className="text-[10px] font-bold text-slate-600">{s.label}</span>
                                <div className={`w-7 h-3.5 rounded-full relative transition-colors ${s.active ? 'bg-indigo-500' : 'bg-slate-200'}`}>
                                  <div className={`absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full transition-all ${s.active ? 'right-0.5' : 'left-0.5'}`} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Strategic Analytics Toggle */}
                      <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden group shadow-2xl">
                        <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity"><BarChart2 size={100} /></div>
                        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                          <div>
                            <div className="flex items-center gap-3 mb-4">
                              <div className="w-9 h-9 bg-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                                <SparklesIcon size={18} />
                              </div>
                              <h4 className="text-sm font-bold tracking-tight uppercase tracking-wider">AI Operations</h4>
                            </div>
                            <p className="text-[11px] text-white/40 leading-relaxed font-medium">
                              Deploy neural processing for predictive student churn, automated lesson planning, and dynamic tournament matchmaking.
                            </p>
                          </div>
                          <div className="flex flex-col gap-2.5">
                             <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                   <Zap size={14} className="text-blue-400" />
                                   <span className="text-[10px] font-bold tracking-wider">PREDICTIVE ANALYTICS</span>
                                </div>
                                <div className="w-7 h-3.5 rounded-full bg-blue-500 relative">
                                   <div className="absolute top-0.5 right-0.5 w-2.5 h-2.5 bg-white rounded-full" />
                                </div>
                             </div>
                             <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                   <Shield size={14} className="text-emerald-400" />
                                   <span className="text-[10px] font-bold tracking-wider">SECURE ISOLATION</span>
                                </div>
                                <div className="w-7 h-3.5 rounded-full bg-emerald-500 relative">
                                   <div className="absolute top-0.5 right-0.5 w-2.5 h-2.5 bg-white rounded-full" />
                                </div>
                             </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* System Events Mockup */}
                    <div className="lg:col-span-4 space-y-8">
                      <div className="p-8 sm:p-10 rounded-[3rem] bg-slate-50 border border-slate-100 h-full flex flex-col shadow-inner">
                        <div className="flex items-center justify-between mb-10">
                          <div>
                            <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">Real-time Stream</h4>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Audit Log</p>
                          </div>
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.6)] animate-pulse" />
                        </div>
                        <div className="space-y-8 flex-1">
                          {[
                            { name: 'Rohan Mehta', event: 'Branding Updated', time: '2m ago', color: 'bg-blue-50 text-blue-500' },
                            { name: 'Ishani Shah', event: 'Feature Toggled', time: '14m ago', color: 'bg-amber-50 text-amber-500' },
                            { name: 'System Core', event: 'Cache Purged', time: '1h ago', color: 'bg-slate-200 text-slate-600' },
                            { name: 'Karan Gupta', event: 'API Key Rotated', time: '3h ago', color: 'bg-red-50 text-red-500' }
                          ].map((item, i) => (
                            <motion.div 
                              key={i}
                              initial={{ opacity: 0, x: 20 }}
                              whileInView={{ opacity: 1, x: 0 }}
                              viewport={{ once: true }}
                              transition={{ delay: 0.6 + (i * 0.1) }}
                              className="flex items-center gap-4"
                            >
                              <div className={`w-10 h-10 rounded-xl ${item.color} shadow-sm flex items-center justify-center font-bold text-[10px]`}>
                                {item.name.split(' ').map(n => n[0]).join('')}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mt-0.5">{item.event}</p>
                              </div>
                              <span className="ml-auto text-[9px] text-slate-300 font-bold">{item.time}</span>
                            </motion.div>
                          ))}
                        </div>
                        <button className="w-full mt-12 py-5 bg-slate-900 text-white rounded-2xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-all shadow-xl shadow-black/10">
                          Secure Save & Deploy
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Parallax Floating Widgets */}
              <FloatingWidget 
                delay={1} 
                className="absolute -right-16 top-1/4 z-20"
                yOffset={-150}
              >
                <div className="bg-white/80 backdrop-blur-xl p-6 rounded-3xl shadow-2xl border border-white/50 w-64">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white">
                      <SparklesIcon size={14} />
                    </div>
                    <div className="h-1.5 w-24 bg-slate-100 rounded-full" />
                  </div>
                  <div className="h-4 w-40 bg-slate-900 rounded-lg mb-2" />
                  <div className="h-1.5 w-20 bg-slate-200 rounded-full" />
                </div>
              </FloatingWidget>

              <FloatingWidget 
                delay={1.2} 
                className="absolute -left-16 bottom-1/4 z-20"
                yOffset={150}
              >
                <div className="bg-slate-900 p-6 rounded-3xl shadow-2xl w-64">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-3 h-3 rounded-full bg-emerald-500" />
                    <div className="h-1 w-20 bg-white/20 rounded-full" />
                  </div>
                  <div className="space-y-3">
                    <div className="h-1.5 w-full bg-white/10 rounded-full" />
                    <div className="h-1.5 w-3/4 bg-white/10 rounded-full" />
                  </div>
                </div>
              </FloatingWidget>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-40 px-6 relative overflow-hidden">
          <div className="max-w-7xl mx-auto relative z-10">
            <motion.div 
              {...fadeInUp}
              className="text-center mb-24"
            >
              <h2 className="mb-6 text-slate-900">Built for Excellence.</h2>
              <p className="max-w-xl mx-auto text-slate-500 leading-relaxed">Sophisticated tools designed to automate the trivial, so you can focus on performance.</p>
            </motion.div>
            
            <motion.div 
              variants={staggerContainer}
              initial="initial"
              whileInView="whileInView"
              viewport={{ once: true }}
              className="grid grid-cols-1 md:grid-cols-3 gap-8"
            >
              {features.map((f, i) => (
                <motion.div 
                  key={i}
                  variants={fadeInUp}
                  whileHover={{ y: -12, scale: 1.02 }}
                  className="bg-white p-6 sm:p-8 md:p-12 rounded-[2.5rem] border border-secondary shadow-sm hover:shadow-2xl hover:shadow-black/5 transition-all duration-500 group cursor-default h-full overflow-hidden"
                >
                  <div className="w-16 h-16 bg-slate-50 text-slate-900 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-slate-900 group-hover:text-white transition-all duration-700 transform group-hover:rotate-[10deg]">
                    {f.icon}
                  </div>
                  <h3 className="text-lg sm:text-xl md:text-2xl font-bold mb-4 text-slate-900 tracking-tighter leading-tight break-words hyphens-auto">{f.title}</h3>
                  <p className="text-slate-500 leading-relaxed">{f.desc}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-40 px-6 bg-secondary/30 relative">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-24 items-center">
            <motion.div {...fadeInUp}>
              <span className="text-slate-900 font-bold uppercase tracking-[0.2em] text-[11px] mb-6 inline-block">Absolute Simplicity</span>
              <h2 className="text-4xl md:text-6xl font-extrabold tracking-tighter mb-12 leading-[1.1]">The Roadmap to <br /> Digital Superiority.</h2>
              <motion.div 
                variants={staggerContainer}
                initial="initial"
                whileInView="whileInView"
                viewport={{ once: true }}
                className="space-y-16"
              >
                {[
                  { n: '01', t: 'Initialize Your Brand', d: 'Deploy your academy profile and structure in seconds. Precision configuration at your fingertips.' },
                  { n: '02', t: 'Seamless Migration', d: 'Transition your entire student database with elite precision. No data left behind.' },
                  { n: '03', t: 'Execute & Scale', d: 'Activate intelligent automation and watch your academy scale beyond boundaries.' },
                ].map((s, i) => (
                  <motion.div 
                    key={i} 
                    variants={fadeInUp}
                    className="flex gap-8 group"
                  >
                    <span className="text-5xl font-black text-slate-100 group-hover:text-slate-900 transition-colors duration-500 leading-none">{s.n}</span>
                    <div>
                      <h4 className="text-xl font-bold mb-3 tracking-tight text-slate-900">{s.t}</h4>
                      <p className="text-slate-500 text-base leading-relaxed">{s.d}</p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] as const }}
              className="relative"
            >
              <div className="absolute inset-0 bg-primary rounded-[3rem] rotate-3 opacity-[0.02]" />
              <div className="relative bg-white border border-secondary p-8 md:p-10 rounded-[3rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)]">
                 <div className="flex items-center justify-between mb-8 pb-6 border-b border-slate-50">
                    <div className="flex items-center">
                       <img src="/logo.png" alt="AF" className="h-8 w-auto mix-blend-multiply" />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">Platform Control</p>
                        <p className="text-sm font-bold text-slate-900">System Configuration</p>
                    </div>
                    <div className="h-8 w-24 bg-slate-900 rounded-full flex items-center justify-center text-[10px] font-bold text-white uppercase tracking-tighter">Live Session</div>
                 </div>

                 <div className="space-y-8">
                    {/* Registration & Limits Mockup */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 text-slate-900 font-bold mb-1">
                        <Zap className="w-4 h-4 text-amber-500" />
                        <span className="text-xs uppercase tracking-wider">Feature Toggles</span>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        {[
                          { label: 'AI Intelligence Engine', active: true, icon: SparklesIcon },
                          { label: 'WhatsApp Automation', active: true, icon: MessageSquare },
                          { label: 'Global Tournament Module', active: false, icon: Trophy }
                        ].map((item, i) => (
                          <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-white rounded-lg shadow-sm">
                                <item.icon size={14} className="text-slate-500" />
                              </div>
                              <span className="text-xs font-bold text-slate-700">{item.label}</span>
                            </div>
                            <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${item.active ? 'bg-indigo-600' : 'bg-slate-200'}`}>
                              <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300 ${item.active ? 'left-6' : 'left-1'}`} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Academy Limits */}
                    <div className="bg-slate-900 rounded-3xl p-6 text-white overflow-hidden relative group">
                       <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity"><Layers size={48} /></div>
                       <p className="text-[9px] font-bold text-white/40 uppercase tracking-widest mb-4">Academy Foundation</p>
                       <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                            <p className="text-[9px] font-bold text-white/30 uppercase mb-1">Trial Period</p>
                            <p className="text-xl font-bold">14 Days</p>
                          </div>
                          <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                            <p className="text-[9px] font-bold text-white/30 uppercase mb-1">Max Students</p>
                            <p className="text-xl font-bold">500+</p>
                          </div>
                       </div>
                       <div className="mt-6 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                             <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">All Systems Nominal</span>
                          </div>
                          <RefreshCw size={14} className="text-white/20" />
                       </div>
                    </div>

                    <button className="w-full py-4 bg-indigo-50 text-indigo-600 rounded-2xl font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-indigo-100 transition-all border border-indigo-100/50">
                      Sync Global Changes
                    </button>
                 </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="py-40 px-6 relative">
          <div className="max-w-7xl mx-auto">
            <motion.div 
              {...fadeInUp}
              className="text-center mb-24"
            >
               <h2 className="text-4xl md:text-6xl font-extrabold tracking-tighter mb-6 text-slate-900">Transparent Intelligence.</h2>
               <p className="text-slate-500 text-lg">Predictable pricing for exponential growth.</p>
            </motion.div>
            
            <motion.div 
              variants={staggerContainer}
              initial="initial"
              whileInView="whileInView"
              viewport={{ once: true }}
              className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch"
            >
              {/* Foundation Plan */}
              <motion.div 
                variants={fadeInUp}
                whileHover={{ y: -5 }}
                className="bg-white p-12 rounded-[2.5rem] border border-secondary flex flex-col transition-all hover:border-slate-900/10"
              >
                 <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 inline-block">Foundation</span>
                 <div className="text-5xl font-extrabold tracking-tighter mb-8 text-slate-900">$0 <span className="text-lg font-normal text-slate-400 italic">/ 3 days</span></div>
                 <ul className="space-y-5 mb-12 flex-1">
                   {['Up to 5 Elite Students', '2 Active Strategic Batches', 'Core CRM Access', 'Full Mobile Mobility'].map((l, i) => (
                     <li key={i} className="flex items-center gap-4 text-slate-600">
                       <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center">
                         <Check size={12} className="text-slate-900" />
                       </div>
                       <span className="text-base font-medium">{l}</span>
                     </li>
                   ))}
                 </ul>
                 <button 
                  onClick={() => navigate('/signup')} 
                  className="pill-button w-full bg-slate-100 text-slate-900 hover:bg-slate-200 active:scale-95 transition-all"
                 >
                  Initiate Trial
                 </button>
              </motion.div>

              {/* Accelerated Plan */}
              <motion.div 
                variants={fadeInUp}
                whileHover={{ y: -15, scale: 1.05 }}
                className="bg-slate-900 p-12 rounded-[2.5rem] flex flex-col shadow-[0_40px_80px_-20px_rgba(0,0,0,0.3)] z-10 transform scale-105"
              >
                 <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/50 mb-4 inline-block">Accelerated</span>
                 <div className="text-5xl font-extrabold tracking-tighter text-white mb-8">$29 <span className="text-lg font-normal text-white/50 italic">/ month</span></div>
                 <ul className="space-y-5 mb-12 flex-1">
                   {['Infinite Student Capacity', 'Global Batch Management', 'Intelligent Fee Automation', 'Advanced Growth Analytics', 'Omnichannel Integration', 'Priority Tactical Support'].map((l, i) => (
                     <li key={i} className="flex items-center gap-4 text-white/90">
                       <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center">
                         <Check size={12} className="text-white" />
                       </div>
                       <span className="text-base font-medium">{l}</span>
                     </li>
                   ))}
                 </ul>
                 <button onClick={() => navigate('/signup')} className="pill-button w-full bg-white text-slate-900 hover:bg-white/90 active:scale-95 transition-all">Go Accelerated</button>
              </motion.div>

              {/* Dominion Plan */}
              <motion.div 
                variants={fadeInUp}
                whileHover={{ y: -5 }}
                className="bg-white p-12 rounded-[2.5rem] border border-secondary flex flex-col transition-all hover:border-slate-900/10"
              >
                 <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 inline-block">Dominion</span>
                 <div className="text-5xl font-extrabold tracking-tighter mb-8 text-slate-900">$249 <span className="text-lg font-normal text-slate-400 italic">/ year</span></div>
                 <ul className="space-y-5 mb-12 flex-1">
                   {['Everything in Accelerated', 'Strategic Yearly Discount', 'Direct Tactical Training', 'Full Bespoke Branding', 'Advanced Neural API Access'].map((l, i) => (
                     <li key={i} className="flex items-center gap-4 text-slate-600">
                       <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center">
                         <Check size={12} className="text-slate-900" />
                       </div>
                       <span className="text-base font-medium">{l}</span>
                     </li>
                   ))}
                 </ul>
                 <button 
                  onClick={() => navigate('/signup')} 
                  className="pill-button w-full border-2 border-slate-200 text-slate-900 hover:bg-slate-50 active:scale-95 transition-all"
                 >
                  Request Dominion
                 </button>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-24 px-6 border-t border-secondary relative overflow-hidden">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-12 relative z-10">
            <div className="flex flex-col items-center md:items-start gap-4">
              <div className="flex items-center">
                <img src="/logo.png" alt="AcademyFlow" className="h-64 w-auto mix-blend-multiply scale-125" />
              </div>
              <p className="text-slate-400 text-sm font-medium">Elevating academies into the future.</p>
            </div>
            <div className="flex gap-12 text-sm text-slate-500 font-bold uppercase tracking-widest">
              <a href="#" className="hover:text-slate-900 transition-colors">Privacy</a>
              <a href="#" className="hover:text-slate-900 transition-colors">Terms</a>
              <a href="#" className="hover:text-slate-900 transition-colors">Support</a>
            </div>
            <p className="text-slate-300 text-sm font-medium">© 2026 AcademyFlow. All rights reserved.</p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default LandingPage;
