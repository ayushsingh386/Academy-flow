
import React, { useState } from 'react';
import { X, Shield, Lock, Mail, Loader2, Check, Copy } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Props {
  studentId: string;
  studentName: string;
  currentEmail?: string;
  onClose: () => void;
}

const ParentAccessModal: React.FC<Props> = ({ studentId, studentName, currentEmail, onClose }) => {
  const [email, setEmail] = useState(currentEmail || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const { toast } = useToast();

  const handleCreate = async () => {
    if (!email || !password) {
      toast('Email and password are required', 'error');
      return;
    }
    if (password.length < 6) {
      toast('Password must be at least 6 characters', 'error');
      return;
    }

    setSaving(true);
    try {
      await fetchWithAuth(`/students/${studentId}/portal-access`, {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      setSuccess(true);
      toast('Portal access created successfully!', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const copyCredentials = () => {
    const text = `Parent Portal Access for ${studentName}\nEmail: ${email}\nPassword: ${password}\nURL: ${window.location.origin}/login`;
    navigator.clipboard.writeText(text);
    toast('Credentials copied to clipboard!', 'success');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()} data-lenis-prevent>
        <div className="p-6 border-b border-slate-100 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white">
              <Shield size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Portal Access</h2>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{studentName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-5">
          {success ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <Check size={32} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Account Created!</h3>
                <p className="text-sm text-slate-500 mt-1">Share these credentials with the parent safely.</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl text-left space-y-2">
                <p className="text-xs text-slate-400 font-bold">Email: <span className="text-slate-900">{email}</span></p>
                <p className="text-xs text-slate-400 font-bold">Password: <span className="text-slate-900">{password}</span></p>
              </div>
              <button onClick={copyCredentials} className="w-full py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-800 transition-all">
                <Copy size={16} /> Copy & Close
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Parent Email (Login ID)</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 text-slate-400" size={16} />
                  <input 
                    type="email" 
                    value={email} 
                    onChange={e => setEmail(e.target.value)}
                    placeholder="parent@email.com"
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Initial Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    value={password} 
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                  />
                </div>
              </div>

              <button 
                onClick={handleCreate} 
                disabled={saving}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-100 hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : 'Create Login Credentials'}
              </button>
              <p className="text-[10px] text-center text-slate-400 font-medium">Parents will use these to log in at /login</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParentAccessModal;
