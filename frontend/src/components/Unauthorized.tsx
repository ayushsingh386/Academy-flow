import { XCircle } from 'lucide-react';

const Unauthorized = () => (
  <div className="h-screen w-full flex items-center justify-center bg-slate-50 p-6">
    <div className="text-center p-12 bg-white rounded-[3rem] shadow-2xl border border-rose-100 max-w-md animate-in zoom-in duration-500 relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-32 h-32 bg-rose-50 rounded-full blur-3xl opacity-50"></div>
      
      <div className="w-24 h-24 bg-rose-50 text-rose-500 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner border border-rose-100/50">
         <XCircle size={48} strokeWidth={2.5} />
      </div>
      
      <h1 className="text-3xl font-bold text-slate-900 tracking-tight mb-4 uppercase italic tracking-wider">Access Denied</h1>
      <p className="text-slate-500 font-bold mb-10 leading-relaxed text-sm">
        Your current credentials do not grant access to this administrative console. Please contact your system administrator if this is an error.
      </p>
      
      <button 
        onClick={() => window.history.back()}
        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold uppercase tracking-widest text-[10px] hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20 active:scale-95 flex items-center justify-center gap-2 group"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="group-hover:-translate-x-1 transition-transform"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
        Return to Safety
      </button>
    </div>
  </div>
);

export default Unauthorized;
