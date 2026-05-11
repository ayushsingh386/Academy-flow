 
import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, Sparkles } from 'lucide-react';
import { fetchPublic } from '../lib/api';
import { useToast } from '../context/ToastContext';

const Signup: React.FC = () => {
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Form State
  const [formData, setFormData] = useState({
    academyName: '',
    academyWebsite: '',
    academyAddress: '',
    adminName: '',
    adminAge: '',
    adminGender: 'Male',
    adminPhone: '',
    adminAddress: '',
    email: '',
    password: ''
  });

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      setStep(prev => prev + 1);
      return;
    }

    setIsLoading(true);
    try {
      const { data: { user, session }, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            role: 'Owner',

            full_name: formData.adminName,
            age: formData.adminAge,
            gender: formData.adminGender,
            phone: formData.adminPhone,
            address: formData.adminAddress
          }
        }
      });

      if (authError) throw authError;

      if (user) {
        const token = session?.access_token;
        if (token) {
          await fetchPublic('/academies/provision', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ 
              name: formData.academyName.trim(),
              website: formData.academyWebsite,
              address: formData.academyAddress
            })
          });
        }
        toast("Success! Academy created. Redirecting to your dashboard...", 'success');
        setTimeout(() => navigate('/dashboard'), 2000);
      }
    } catch (err: any) {
      toast(err.message || "Signup failed", 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-xl w-full space-y-8 bg-white p-10 shadow-2xl rounded-[3rem] border border-gray-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full -mr-32 -mt-32 blur-3xl"></div>
        
        <div className="relative text-center">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-2xl bg-slate-900 shadow-xl shadow-slate-200 mb-6">
            <UserPlus className="h-8 w-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight italic uppercase">
            Academy Registration
          </h2>
          <div className="mt-4 flex justify-center items-center gap-2">
            {[1, 2, 3].map(s => (
              <div key={s} className={`h-1.5 rounded-full transition-all duration-300 ${step >= s ? 'w-8 bg-blue-600' : 'w-4 bg-slate-100'}`} />
            ))}
          </div>
          <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">
            Step {step} of 3: {step === 1 ? 'Academy Foundation' : step === 2 ? 'Admin Identity' : 'Final Verification'}
          </p>
        </div>

        <form className="mt-10 space-y-6" onSubmit={handleSignup}>
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Academy Name *</label>
                <input required className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none font-bold transition-all"
                  placeholder="e.g. AcademyFlow Pro" value={formData.academyName} onChange={e => updateField('academyName', e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Official Website</label>
                <input className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none font-bold transition-all"
                  placeholder="www.academy.com" value={formData.academyWebsite} onChange={e => updateField('academyWebsite', e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Physical Address</label>
                <textarea rows={3} className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none font-bold transition-all resize-none"
                  placeholder="Academy HQ Address..." value={formData.academyAddress} onChange={e => updateField('academyAddress', e.target.value)} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Full Name *</label>
                  <input required className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold"
                    placeholder="Admin Name" value={formData.adminName} onChange={e => updateField('adminName', e.target.value)} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Age</label>
                  <input type="number" className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold"
                    placeholder="Years" value={formData.adminAge} onChange={e => updateField('adminAge', e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Gender</label>
                  <select className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 font-bold outline-none"
                    value={formData.adminGender} onChange={e => updateField('adminGender', e.target.value)}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Contact Number</label>
                  <input className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold"
                    placeholder="+1 234 567 890" value={formData.adminPhone} onChange={e => updateField('adminPhone', e.target.value)} />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Login Email *</label>
                <input required type="email" className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold"
                  placeholder="admin@academy.com" value={formData.email} onChange={e => updateField('email', e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Password *</label>
                <input required type="password" className="w-full px-4 py-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-blue-600 outline-none font-bold"
                  placeholder="••••••••" value={formData.password} onChange={e => updateField('password', e.target.value)} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
              <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100 space-y-4">
                <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Academy</span>
                  <span className="text-sm font-bold text-slate-900">{formData.academyName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Administrator</span>
                  <span className="text-sm font-bold text-slate-900">{formData.adminName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Contact</span>
                  <span className="text-sm font-bold text-slate-900">{formData.email}</span>
                </div>
              </div>
              <div className="p-4 bg-blue-50 rounded-2xl flex gap-3 items-start">
                <Sparkles className="text-blue-600 shrink-0 mt-0.5" size={18} />
                <p className="text-[10px] font-bold text-blue-900 leading-relaxed uppercase tracking-tight">
                  By clicking Register, you confirm the provided academy and admin details are accurate for verification purposes.
                </p>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            {step > 1 && (
              <button type="button" onClick={() => setStep(prev => prev - 1)}
                className="w-1/3 py-4 bg-white border border-slate-200 text-slate-900 font-bold text-[10px] uppercase tracking-widest rounded-2xl hover:bg-slate-50 transition-all">
                Back
              </button>
            )}
            <button type="submit" disabled={isLoading}
              className={`flex-1 py-4 bg-slate-900 text-white font-bold text-[10px] uppercase tracking-widest rounded-2xl hover:bg-slate-800 shadow-xl shadow-slate-900/10 transition-all ${isLoading ? 'opacity-50' : ''}`}>
              {isLoading ? 'Processing...' : step < 3 ? 'Continue' : 'Register Academy'}
            </button>
          </div>

          <div className="text-center mt-6">
            <Link to="/login" className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors">Already have an account? Sign In</Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Signup;
