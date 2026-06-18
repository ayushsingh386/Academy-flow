import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link } from 'react-router-dom';
import { LogIn, Lock, UserCircle, Loader2 } from 'lucide-react';

import { fetchPublic } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';
import { ImageWithLoader } from '../components/ImageWithLoader';


const Login: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { academy, subdomain } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      // Clear any existing sessions to prevent mixed-login issues
      await supabase.auth.signOut();
      localStorage.removeItem('staff_token');
      
      // 1. Try Owner Login via Supabase first
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: identifier.trim(),
        password,
      });
      
      if (!authError && data.user) {
        toast('Login successful', 'success');
        const role = data.user?.user_metadata?.role || 'Owner';
        
        // Final redirection logic based on role
        if (role === 'super_admin') {
          navigate('/super-admin');
        } else if (role === 'Owner' || role === 'Admin') {
          navigate('/dashboard');
        } else if (role === 'Coach') {
          navigate('/availability');
        } else if (role === 'Sales Person') {
          navigate('/leads');
        } else {
          navigate('/dashboard');
        }
        return;
      }

      // 2. If Supabase fails, try Staff Login via custom backend
      const result = await fetchPublic('/auth/unified-login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password })
      });

      localStorage.setItem('staff_token', result.token);
      toast('Login successful', 'success');
      
      const role = result.user?.role || 'Staff';
      if (role === 'Coach') window.location.href = '/availability';
      else if (role === 'Sales Person') window.location.href = '/leads';
      else window.location.href = '/dashboard';
      
    } catch (err: any) {
      toast(err.message || 'Login failed', 'error');
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-md w-full space-y-8 bg-white p-10 shadow-2xl rounded-[2rem] border border-gray-100 relative overflow-hidden">
        {/* Decorative background elements */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-blue-50 rounded-full blur-3xl opacity-50"></div>
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-indigo-50 rounded-full blur-3xl opacity-50"></div>

        <div className="relative">
          <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-2xl bg-white shadow-xl shadow-gray-200 mb-6 overflow-hidden border border-gray-50 p-2">
            <ImageWithLoader
              src={academy?.logo_url}
              alt={academy?.name || 'Academy logo'}
              className="w-full h-full object-contain"
              containerClassName="w-full h-full"
              spinnerClassName="text-blue-600 w-5 h-5"
              fallbackTemplate={<LogIn className="h-10 w-10 text-blue-600" />}
            />
          </div>
          <h2 className="text-center text-3xl font-extrabold text-gray-900 tracking-tight">
            {academy?.name || 'Welcome Back'}
          </h2>
          <p className="mt-2 text-center text-sm text-gray-500 font-medium tracking-tight">
            {subdomain ? `Official Login for ${academy?.name}` : 'Manage your academy with AcademyFlow'}
          </p>
        </div>

        <form className="mt-8 space-y-6 relative" onSubmit={handleLogin}>
          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] ml-1 mb-1.5 block" htmlFor="login-identifier">
                Email or Username
              </label>
              <div className="mt-1 relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <UserCircle className="h-5 w-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                </div>
                <input
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  required
                  className="appearance-none rounded-[1.25rem] relative block w-full pl-12 pr-4 py-4 border border-gray-100 placeholder-gray-300 text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 sm:text-sm bg-gray-50/50 focus:bg-white transition-all outline-none font-bold shadow-sm"
                  placeholder="Enter your email or username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] ml-1 mb-1.5 block" htmlFor="password">Password</label>
              <div className="mt-1 relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  className="appearance-none rounded-[1.25rem] relative block w-full pl-12 pr-4 py-4 border border-gray-100 placeholder-gray-300 text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 sm:text-sm bg-gray-50/50 focus:bg-white transition-all outline-none font-bold shadow-sm"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          </div>


          <div className="flex items-center justify-between px-1">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded-lg"
              />
              <label htmlFor="remember-me" className="ml-2 block text-xs text-gray-500 font-bold tracking-tight">
                Remember me
              </label>
            </div>

            <div className="text-xs">
              <a href="#" className="font-bold text-blue-600 hover:text-blue-500 transition-colors uppercase tracking-widest">
                Forgot?
              </a>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center py-4 px-4 border border-transparent text-sm font-bold uppercase tracking-widest rounded-2xl text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:opacity-50 shadow-xl shadow-blue-500/10 transition-all active:scale-[0.98]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin -ml-1 mr-3 h-5 w-5" />
                  Authenticating...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </div>
          
          <div className="text-center mt-8">
            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
              Don't have an account?{' '}
              <Link to="/signup" className="text-blue-600 hover:text-blue-500 transition-colors ml-1">
                Create one
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
