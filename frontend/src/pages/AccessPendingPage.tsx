import React from 'react';
import { motion } from 'framer-motion';
import { Clock, ShieldCheck, Mail, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const AccessPendingPage: React.FC = () => {
  const { signOut, academy } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6 py-12">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100 p-12 text-center"
      >
        <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-3xl flex items-center justify-center mx-auto mb-8 animate-pulse">
          <Clock size={40} />
        </div>
        
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Registration Under Review</h1>
        <p className="text-slate-500 mb-10 leading-relaxed">
          Thanks for joining <span className="font-bold text-slate-900">{academy?.academy_name}</span>! Our team is currently verifying your academy details. You'll be notified via email once your account is activated.
        </p>

        <div className="space-y-4">
          <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl text-left">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Status</p>
              <p className="text-sm font-bold text-slate-700 capitalize">{academy?.status || 'Pending'}</p>
            </div>
          </div>

          <button 
            onClick={() => window.location.href = 'mailto:support@academyflow.com'}
            className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
          >
            <Mail size={18} />
            Contact Support
          </button>

          <button 
            onClick={signOut}
            className="w-full py-4 text-slate-500 font-bold hover:text-slate-800 transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft size={18} />
            Back to Login
          </button>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col items-center gap-4">
          <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">
            AcademyFlow Verification System
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default AccessPendingPage;
