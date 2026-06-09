import React, { useState, useEffect, useCallback } from 'react';
import { 
  Settings, Save, Globe, Loader2, User as UserIcon, Palette, Users, 
  Shield, CreditCard, Bell, Database, Trash2, Layout, Upload, 
  ExternalLink, AlertTriangle, Clock, Mail, 
  History, Download, RefreshCcw, 
  Smartphone, Hash, Key, UserPlus, ShieldCheck, MoreVertical, Edit2, PenTool, Phone, Star, Archive, RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import ImageCropper from '../components/ImageCropper';


// Types
interface Staff {
  id: string;
  username: string;
  full_name: string;
  role: 'Admin' | 'Coach' | 'Sales Person' | 'Owner';
  is_active: boolean;
  email?: string;
  phone?: string;
  created_at: string;
  permissions?: string[];
}

interface SecurityLog {
  id: string;
  event_type: string;
  description: string;
  ip_address: string;
  created_at: string;
  staff?: { username: string; full_name: string };
}

const SETTINGS_TABS = [
  { id: 'profile', label: 'Profile', icon: UserIcon, roles: ['Owner', 'Admin', 'Coach', 'Sales Person'] },
  { id: 'branding', label: 'Branding', icon: Palette, roles: ['Owner', 'Admin'], permission: 'Dashboard' },
  { id: 'users', label: 'Users & Roles', icon: Users, roles: ['Owner', 'Admin'], permission: 'Staff Members' },
  { id: 'security', label: 'Security', icon: Shield, roles: ['Owner', 'Admin', 'Coach', 'Sales Person'] },
  { id: 'billing', label: 'Billing', icon: CreditCard, roles: ['Owner'], permission: 'Academy Plan' },
  { id: 'notifications', label: 'Notifications', icon: Bell, roles: ['Owner', 'Admin', 'Coach', 'Sales Person'] },
  { id: 'preferences', label: 'Preferences', icon: Database, roles: ['Owner', 'Admin'] },
  { id: 'integrations', label: 'Integrations', icon: Key, roles: ['Owner', 'Admin', 'Coach'] },
  { id: 'domain', label: 'Domain', icon: Globe, roles: ['Owner'] },
  { id: 'danger', label: 'Danger Zone', icon: AlertTriangle, roles: ['Owner'] },
];

const MODULES = [
  'Dashboard', 
  'Dashboard: AI', 
  'Dashboard: Stats', 
  'Dashboard: Revenue', 
  'Dashboard: Analytics', 
  'Dashboard: Tasks', 
  'Dashboard: Operations',
  'Leads',
  'Demo Management',
  'Automation',
  'Messages',
  'Students',
  'Batches',
  'Attendance',
  'Homework',
  'Coaches',
  'Availability',
  'Coach Intelligence',
  'Staff Members',
  'Fees & Payments',
  'Academy Plan',
  'Syllabus',
  'Reports',
  'Emergency Logs',
  'Extra Sessions'
];

const SettingsPage: React.FC = () => {
  const { academy, refreshAcademy, user, role, signOut, permissions } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Filter tabs based on role and permissions
  const filteredTabs = SETTINGS_TABS.filter(tab => {
    const roleAllowed = tab.roles.includes(role as any);
    if (!roleAllowed) return false;
    
    if (role !== 'Owner' && tab.permission) {
      return permissions?.includes(tab.permission);
    }
    
    return true;
  });

  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(location.search);
    const initialTab = params.get('tab') || 'profile';
    // Ensure initial tab is allowed
    return filteredTabs.find(t => t.id === initialTab) ? initialTab : filteredTabs[0]?.id || 'profile';
  });

  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);
  
  // Academy & Profile Data
  const [academyData, setAcademyData] = useState({
    academy_name: '',
    logo_url: '',
    contact_number: '',
    academy_address: '',
    academy_website: '',
    description: '',
    primary_color: '#3b82f6',
    secondary_color: '#1e293b',
    timezone: 'UTC',
    date_format: 'DD/MM/YYYY',
    slug: '',
    notification_prefs: { email: true, whatsapp: true, sms: false },
    attendance_risk_threshold_percent: 75
  });

  const [personalData, setPersonalData] = useState({
    full_name: '',
    email: '',
    phone: '',
    current_password: '',
    new_password: ''
  });

  const [calendlyOrgUrl, setCalendlyOrgUrl] = useState('');
  const [calendlyLink, setCalendlyLink] = useState('');

  const fetchCalendlyConfig = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/calendly/config');
      if (res) {
        setCalendlyOrgUrl(res.calendly_org_url || '');
        setCalendlyLink(res.calendly_link || '');
      }
    } catch { /* ignore */ }
  }, []);

  const handleCalendlySave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetchWithAuth('/calendly/config', {
        method: 'PUT',
        body: JSON.stringify({
          calendly_org_url: calendlyOrgUrl,
          calendly_link: calendlyLink
        })
      });
      toast('Calendly config saved', 'success');
    } catch (err: any) {
      toast(err.message || 'Update failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Staff Management State
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [viewModeStaff, setViewModeStaff] = useState<'active' | 'archived'>('active');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [staffFormData, setStaffFormData] = useState({
    username: '',
    password: '',
    full_name: '',
    role: 'Coach' as Staff['role'],
    email: '',
    phone: '',
    permissions: [] as string[]
  });

  // Cropper State
  const [cropModal, setCropModal] = useState<{ image: string; type: 'logo' | 'favicon' } | null>(null);


  // Fetching Logic
  const fetchStaffData = useCallback(async () => {
    try {
      setFetchingData(true);
      const endpoint = viewModeStaff === 'active' ? '/staff' : '/staff/archived';
      const response = await fetchWithAuth(endpoint);
      setStaffList(response || []);
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'An error occurred fetching staff data', 'error');
    } finally {
      setFetchingData(false);
    }
  }, [viewModeStaff, toast]);

  const fetchSecurityLogs = useCallback(async () => {
    setFetchingData(true);
    try {
      const logs = await fetchWithAuth('/academies/settings/security');
      setSecurityLogs(logs || []);
    } catch {
      // Failed silently for logs
    } finally {
      setFetchingData(false);
    }
  }, []);

  useEffect(() => {
    if (academy) {
      setAcademyData({
        academy_name: academy.academy_name || '',
        logo_url: academy.logo_url || '',
        contact_number: academy.contact_number || '',
        academy_address: academy.academy_address || '',
        academy_website: academy.academy_website || '',
        description: academy.description || '',
        primary_color: academy.primary_color || '#3b82f6',
        secondary_color: academy.secondary_color || '#1e293b',
        timezone: academy.timezone || 'UTC',
        date_format: academy.date_format || 'DD/MM/YYYY',
        slug: academy.slug || '',
        notification_prefs: academy.notification_prefs || { email: true, whatsapp: true, sms: false },
        attendance_risk_threshold_percent: academy.attendance_risk_threshold_percent ?? 75
      });
    }
    
    if (user) {
      setPersonalData(prev => ({
        ...prev,
        full_name: user.user_metadata?.full_name || '',
        email: user.email || '',
        phone: user.user_metadata?.phone || ''
      }));
    }

    if (activeTab === 'users') fetchStaffData();
    if (activeTab === 'security') fetchSecurityLogs();
    if (activeTab === 'integrations') fetchCalendlyConfig();
  }, [academy, user, activeTab, fetchStaffData, fetchSecurityLogs, fetchCalendlyConfig]);

  // Real-time Theme Preview
  useEffect(() => {
    const root = document.documentElement;
    const hexToHsl = (hex: string) => {
      let r = 0, g = 0, b = 0;
      if (hex.length === 4) {
        r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16);
      } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16); g = parseInt(hex.substring(3, 5), 16); b = parseInt(hex.substring(5, 7), 16);
      }
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const l = (max + min) / 2;
      let h = 0, s = 0;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
      }
      return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
    };

    if (academyData.primary_color) {
      const hsl = hexToHsl(academyData.primary_color);
      const l = parseInt(hsl.split(' ')[2]);
      root.style.setProperty('--primary', hsl);
      root.style.setProperty('--ring', hsl);
      const fg = l > 70 ? '222.2 47.4% 11.2%' : '210 40% 98%';
      root.style.setProperty('--primary-foreground', fg);
    }
    if (academyData.secondary_color) {
      const hsl = hexToHsl(academyData.secondary_color);
      root.style.setProperty('--secondary', hsl);
    }
    
    return () => {
      if (academy?.primary_color) {
        const hsl = hexToHsl(academy.primary_color);
        const l = parseInt(hsl.split(' ')[2]);
        root.style.setProperty('--primary', hsl);
        const fg = l > 70 ? '222.2 47.4% 11.2%' : '210 40% 98%';
        root.style.setProperty('--primary-foreground', fg);
      }
      if (academy?.secondary_color) {
        const hsl = hexToHsl(academy.secondary_color);
        root.style.setProperty('--secondary', hsl);
      }
    };
  }, [academyData.primary_color, academyData.secondary_color, academy]);

  // Handlers
  const handleAcademyUpdate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      await fetchWithAuth('/academies/settings', {
        method: 'PUT',
        body: JSON.stringify(academyData)
      });
      await refreshAcademy();
      toast('Settings updated successfully', 'success');
    } catch (err: any) {
      toast(err.message || 'Update failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePersonalUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetchWithAuth('/staff/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: personalData.full_name,
          phone: personalData.phone,
          password: personalData.new_password || undefined
        })
      });
      toast('Profile updated successfully', 'success');
      setPersonalData(prev => ({ ...prev, new_password: '', current_password: '' }));
    } catch (err: any) {
      toast(err.message || 'Update failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const method = editingStaff ? 'PATCH' : 'POST';
      const url = editingStaff ? `/staff/${editingStaff.id}` : '/staff';
      
      await fetchWithAuth(url, {
        method,
        body: JSON.stringify(staffFormData)
      });

      toast(editingStaff ? 'Staff updated' : 'Staff added successfully', 'success');
      setShowStaffModal(false);
      setEditingStaff(null);
      fetchStaffData();
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSlugUpdate = async () => {
    setLoading(true);
    try {
      await fetchWithAuth('/academies/settings/slug', {
        method: 'PATCH',
        body: JSON.stringify({ slug: academyData.slug })
      });
      await refreshAcademy();
      toast('URL updated successfully', 'success');
    } catch (err: any) {
      toast(err.message || 'Update failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDangerAction = async (action: 'reset' | 'delete') => {
    const confirmText = action === 'reset' ? 'RESET MY DATA' : 'DELETE ACADEMY';
    const input = prompt(`Warning: This action is permanent. Type "${confirmText}" to proceed:`);
    
    if (input === confirmText) {
      setLoading(true);
      try {
        if (action === 'reset') {
          await fetchWithAuth('/academies/settings/danger/reset', {
            method: 'POST',
            body: JSON.stringify({ confirmation: confirmText })
          });
          toast('Data reset successful', 'success');
        } else {
          await fetchWithAuth('/academies/settings/danger/delete', {
            method: 'DELETE',
            body: JSON.stringify({ confirmation: confirmText })
          });
          toast('Academy deleted. Logging out...', 'success');
          setTimeout(() => { signOut(); navigate('/'); }, 2000);
        }
      } catch (err: any) {
        toast(err.message || 'Action failed', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleManagePlan = async () => {
    setLoading(true);
    try {
      const response = await fetchWithAuth('/stripe/portal', {
        method: 'POST'
      });
      
      if (response && response.url) {
        window.location.href = response.url;
      } else {
        toast('Could not generate billing portal link', 'error');
      }
    } catch (err: any) {
      toast(err.message || 'Failed to open billing portal', 'error');
    } finally {
      setLoading(false);
    }
  };


  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'favicon') => {
    if (e.target.files && e.target.files.length > 0) {
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        setCropModal({ image: reader.result as string, type });
      });
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleCropComplete = async (blob: Blob) => {
    if (!cropModal) return;
    
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', blob, cropModal.type === 'logo' ? 'logo.png' : 'favicon.png');
      
      const response = await fetchWithAuth(`/academies/settings/upload-${cropModal.type}`, {
        method: 'POST',
        body: formData,
        // Don't stringify FormData
        headers: {} 
      });
      
      setAcademyData(prev => ({ 
        ...prev, 
        [cropModal.type === 'logo' ? 'logo_url' : 'favicon_url']: cropModal.type === 'logo' ? response.logo_url : response.favicon_url
      }));
      
      toast(`${cropModal.type === 'logo' ? 'Logo' : 'Favicon'} updated`, 'success');
      setCropModal(null);
    } catch (err: any) {
      toast(err.message || 'Upload failed', 'error');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="flex flex-col md:flex-row gap-8 pb-20">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 shrink-0">
        <div className="bg-white rounded-2xl border border-gray-100 p-2 sticky top-6 shadow-sm">
          <div className="px-4 py-3 mb-2 flex items-center gap-2">
            <Layout className="text-primary" size={16} />
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Settings</h2>
          </div>
          <nav className="space-y-1">
            {filteredTabs.map(tab => (
              <button 
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  navigate(`/settings?tab=${tab.id}`, { replace: true });
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === tab.id 
                    ? 'bg-primary/5 text-primary shadow-sm' 
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                }`}
              >
                <tab.icon size={18} strokeWidth={activeTab === tab.id ? 2.5 : 2} />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4">
               <div>
                 <div className="flex items-center gap-2 mb-1">
                    <Settings className="text-gray-400" size={14} />
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">AcademyFlow Config</span>
                 </div>
                 <h1 className="text-2xl font-black text-gray-900 capitalize tracking-tight">{activeTab.replace('-', ' ')}</h1>
               </div>
               {activeTab === 'users' && (
                 <button 
                   onClick={() => { 
                     setEditingStaff(null); 
                     setStaffFormData({ username: '', password: '', full_name: '', role: 'Coach', email: '', phone: '', permissions: [] });
                     setShowStaffModal(true); 
                   }}
                   className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-sm active:scale-95"
                 >
                   <UserPlus size={18} />
                   Add Staff
                 </button>
               )}
            </div>

            {/* Content Sections */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[500px]">
              
              {/* PROFILE TAB */}
              {activeTab === 'profile' && (
                <div className="p-6 md:p-10 space-y-12">
                  <form onSubmit={handlePersonalUpdate} className="grid grid-cols-1 md:grid-cols-2 gap-10">
                    <div className="space-y-6">
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2 flex items-center gap-2">
                        <UserIcon size={14} /> Personal Information
                      </h3>
                      <Input label="Full Name" value={personalData.full_name} onChange={v => setPersonalData({...personalData, full_name: v})} />
                      <Input label="Email Address" value={personalData.email} disabled />
                      <div className="relative">
                        <Input label="Contact Number" value={personalData.phone} onChange={v => setPersonalData({...personalData, phone: v})} />
                        <Phone className="absolute right-4 top-10 text-gray-300" size={14} />
                      </div>
                    </div>
                    <div className="space-y-6">
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2 flex items-center gap-2">
                        <Key size={14} /> Update Security
                      </h3>
                      <Input label="Current Password" type="password" value={personalData.current_password} onChange={v => setPersonalData({...personalData, current_password: v})} placeholder="••••••••" />
                      <Input label="New Password" type="password" value={personalData.new_password} onChange={v => setPersonalData({...personalData, new_password: v})} placeholder="••••••••" />
                    </div>
                    <div className="md:col-span-2 pt-6 flex justify-end border-t border-gray-50">
                      <button disabled={loading} type="submit" className="flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-lg active:scale-95 disabled:opacity-50">
                        {loading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                        Save Profile
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* BRANDING TAB */}
              {activeTab === 'branding' && (
                <div className="p-6 md:p-10">
                  <form onSubmit={handleAcademyUpdate} className="space-y-12">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                      <div className="space-y-8">
                        <div className="space-y-4">
                          <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                            <PenTool size={14} /> Identity Colors
                          </label>
                          <div className="flex gap-4">
                            <div className="flex-1 p-5 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col items-center gap-3">
                               <input type="color" value={academyData.primary_color} onChange={e => setAcademyData({...academyData, primary_color: e.target.value})} className="w-14 h-14 rounded-full border-4 border-white shadow-sm cursor-pointer" />
                               <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Primary</span>
                            </div>
                            <div className="flex-1 p-5 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col items-center gap-3">
                               <input type="color" value={academyData.secondary_color} onChange={e => setAcademyData({...academyData, secondary_color: e.target.value})} className="w-14 h-14 rounded-full border-4 border-white shadow-sm cursor-pointer" />
                               <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Secondary</span>
                            </div>
                          </div>
                        </div>
                        <Input label="Academy Name" value={academyData.academy_name} onChange={v => setAcademyData({...academyData, academy_name: v})} />
                        <Input label="Website URL" value={academyData.academy_website} onChange={v => setAcademyData({...academyData, academy_website: v})} />
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center justify-between">
                              Attendance Risk Threshold (%)
                              <span className="text-primary font-black">{academyData.attendance_risk_threshold_percent}%</span>
                            </label>
                            <input 
                              type="range" 
                              min="0" max="100" 
                              value={academyData.attendance_risk_threshold_percent} 
                              onChange={e => setAcademyData({...academyData, attendance_risk_threshold_percent: parseInt(e.target.value)})} 
                              className="w-full accent-primary" 
                            />
                            <p className="text-[10px] text-gray-400 font-medium">Students below this attendance % will be marked as "At Risk".</p>
                        </div>
                      </div>

                      <div className="space-y-8">
                        <div className="space-y-4">
                          <label className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                            <Upload size={14} /> Academy Logo
                          </label>
                          <div className="p-10 border-2 border-dashed border-gray-100 rounded-[2rem] bg-gray-50/50 flex flex-col items-center gap-4 group hover:border-primary/30 transition-colors cursor-pointer text-center relative">
                             <input 
                               type="file" 
                               className="absolute inset-0 opacity-0 cursor-pointer" 
                               accept="image/*"
                               onChange={(e) => onFileSelect(e, 'logo')}
                             />
                             {academyData.logo_url ? (
                               <div className="relative group">
                                 <img src={academyData.logo_url} alt="Logo" className="h-24 w-auto object-contain transition-transform group-hover:scale-105" />
                                 <button type="button" onClick={() => setAcademyData({...academyData, logo_url: ''})} className="absolute -top-3 -right-3 p-2 bg-red-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-20"><Trash2 size={12} /></button>
                               </div>
                             ) : (
                               <>
                                 <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-gray-300 group-hover:text-primary transition-colors">
                                   <Upload size={28} />
                                 </div>
                                 <div>
                                   <p className="text-sm font-bold text-gray-600">Click to upload logo</p>
                                   <p className="text-[10px] text-gray-400 mt-1 uppercase font-bold">200x200 suggested (max 2MB)</p>
                                 </div>
                               </>
                             )}
                          </div>

                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Academy Description</label>
                            <textarea value={academyData.description} onChange={e => setAcademyData({...academyData, description: e.target.value})} rows={4} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-medium focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary/20 outline-none transition-all resize-none" placeholder="Briefly describe your academy..." />
                        </div>
                      </div>
                    </div>
                    {/* Theme Preview Card */}
                    <div className="bg-gray-50/50 rounded-[2.5rem] p-8 border border-gray-100">
                      <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                        <PenTool size={14} /> Theme Interaction Preview
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {/* Primary Preview */}
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
                              <Shield size={20} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-gray-900">Primary System</p>
                              <p className="text-[10px] text-gray-400 font-bold uppercase">Buttons & Controls</p>
                            </div>
                          </div>
                          <div className="h-10 w-full rounded-xl bg-primary/5 border border-primary/10 flex items-center justify-center">
                            <div className="h-1.5 w-24 rounded-full bg-primary/20" />
                          </div>
                        </div>

                        {/* Secondary Preview */}
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-secondary flex items-center justify-center text-white shadow-lg shadow-secondary/20">
                              <Star size={20} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-gray-900">Secondary Accent</p>
                              <p className="text-[10px] text-gray-400 font-bold uppercase">Status & Highlights</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <div className="h-2.5 w-2.5 rounded-full bg-secondary animate-pulse shadow-sm shadow-secondary/50" />
                            <span className="text-[10px] font-black text-secondary uppercase tracking-[0.2em]">Live Preview Active</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-8 border-t border-gray-50">
                        <button 
                          disabled={loading} 
                          type="submit" 
                          className="flex items-center gap-3 px-10 py-4 bg-gradient-to-r from-primary to-secondary text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:brightness-110 transition-all shadow-xl active:scale-95 disabled:opacity-50"
                        >
                          {loading ? <Loader2 size={18} className="animate-spin" /> : <Shield size={18} />}
                          Deploy Brand Identity
                        </button>
                    </div>
                  </form>
                </div>
              )}

              {/* USERS & ROLES TAB */}
              {activeTab === 'users' && (
                <div className="flex flex-col h-full">
                  <div className="flex bg-gray-50 p-1 rounded-2xl w-full md:w-fit border border-gray-100 overflow-x-auto scrollbar-hide mb-6 ml-6 md:ml-10">
                     {(['active', 'archived'] as const).map(mode => (
                        <button 
                          key={mode}
                          onClick={() => setViewModeStaff(mode)}
                          className={`flex-1 md:flex-none px-4 md:px-5 py-2 md:py-2.5 text-[10px] font-bold rounded-xl transition-all tracking-widest uppercase whitespace-nowrap ${viewModeStaff === mode ? 'bg-white text-blue-600 shadow-md border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}
                        >
                          {mode}
                        </button>
                     ))}
                  </div>
                  {fetchingData ? (
                    <div className="flex flex-col items-center justify-center py-32 gap-4">
                      <Loader2 className="text-primary animate-spin" size={40} />
                      <p className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">Synchronizing Team...</p>
                    </div>
                  ) : staffList.length === 0 ? (
                    <div className="text-center py-32 space-y-6">
                      <div className="w-20 h-20 bg-gray-50 rounded-[2rem] flex items-center justify-center mx-auto">
                        <Users size={40} className="text-gray-200" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-gray-900">No team members found</p>
                        <p className="text-sm text-gray-400">Your {viewModeStaff} staff list is empty.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-gray-50/50 border-b border-gray-100">
                          <tr>
                            <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Team Member</th>
                            <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Role</th>
                            <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Status</th>
                            <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {staffList.map(staff => (
                            <tr key={staff.id} className="hover:bg-gray-50/30 transition-colors group">
                              <td className="px-8 py-5">
                                <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 rounded-2xl bg-primary/5 text-primary flex items-center justify-center font-black uppercase text-lg shadow-sm border border-primary/10">
                                    {staff.full_name?.[0] || staff.username?.[0]}
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-sm font-black text-gray-900">{staff.full_name}</span>
                                    <span className="text-[11px] text-gray-400 font-bold uppercase tracking-tight italic">@{staff.username}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-8 py-5">
                                <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                                  staff.role === 'Owner' ? 'bg-purple-50 border-purple-100 text-purple-600' :
                                  staff.role === 'Admin' ? 'bg-primary/5 border-primary/10 text-primary' :
                                  'bg-slate-50 border-slate-100 text-slate-600'

                                }`}>
                                  {staff.role}
                                </span>
                              </td>
                              <td className="px-8 py-5">
                                <div className="flex justify-center">
                                  <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2.5 ${staff.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                                    <div className={`w-2 h-2 rounded-full ${staff.is_active ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                                    {staff.is_active ? 'Online' : 'Blocked'}
                                  </div>
                                </div>
                              </td>
                              <td className="px-8 py-5 text-right relative">
                                <button onClick={() => setActiveMenu(activeMenu === staff.id ? null : staff.id)} className="p-2.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-all">
                                  <MoreVertical size={20} />
                                </button>
                                {activeMenu === staff.id && (
                                  <>
                                    <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                                    <div className="absolute right-8 top-16 w-56 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2.5 z-20 animate-in fade-in zoom-in-95 duration-200">
                                      <button 
                                        onClick={() => {
                                          setEditingStaff(staff);
                                          setStaffFormData({
                                            username: staff.username,
                                            password: '',
                                            full_name: staff.full_name,
                                            role: staff.role,
                                            email: staff.email || '',
                                            phone: staff.phone || '',
                                            permissions: staff.permissions || []
                                          });
                                          setShowStaffModal(true);
                                          setActiveMenu(null);
                                        }}
                                        className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest text-gray-600 hover:bg-gray-50 hover:text-primary flex items-center gap-3 transition-colors"

                                      >
                                        <Edit2 size={16} /> Edit Member
                                      </button>
                                      {staff.role !== 'Owner' && (
                                        viewModeStaff === 'active' ? (
                                          <button 
                                            onClick={async () => {
                                              if(!window.confirm(`Archive ${staff.full_name}?`)) return;
                                              await fetchWithAuth(`/staff/${staff.id}/archive`, { method: 'PATCH' });
                                              toast(`Staff archived successfully`, 'success');
                                              fetchStaffData();
                                              setActiveMenu(null);
                                            }}
                                            className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest text-orange-600 hover:bg-orange-50 flex items-center gap-3 transition-colors"
                                          >
                                            <Archive size={16} />
                                            Archive Staff
                                          </button>
                                        ) : (
                                          <button 
                                            onClick={async () => {
                                              await fetchWithAuth(`/staff/${staff.id}/restore`, { method: 'PATCH' });
                                              toast(`Staff restored successfully`, 'success');
                                              fetchStaffData();
                                              setActiveMenu(null);
                                            }}
                                            className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest text-emerald-600 hover:bg-emerald-50 flex items-center gap-3 transition-colors"
                                          >
                                            <RefreshCw size={16} />
                                            Restore Staff
                                          </button>
                                        )
                                      )}
                                    </div>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SECURITY TAB */}
              {activeTab === 'security' && (
                <div className="p-6 md:p-10 space-y-12">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                     <div className="space-y-8">
                        <div className="flex items-center justify-between border-b border-gray-50 pb-3">
                           <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                             <History size={14} /> Critical Event Logs
                           </h3>
                           <span className="text-[10px] font-black text-primary uppercase tracking-tighter">Real-time</span>
                        </div>
                        <div className="space-y-4">
                           {securityLogs.length === 0 ? (
                             <div className="py-20 text-center border-2 border-dashed border-gray-50 rounded-3xl bg-gray-50/30">
                               <ShieldCheck size={32} className="mx-auto text-gray-200 mb-3" />
                               <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Perfect Security Score</p>
                             </div>
                           ) : (
                             securityLogs.slice(0, 8).map(log => (
                               <div key={log.id} className="flex items-center justify-between p-5 bg-gray-50 hover:bg-white hover:shadow-md hover:ring-1 hover:ring-gray-100 rounded-2xl transition-all group">
                                  <div className="flex items-center gap-4">
                                     <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-gray-400 border border-gray-100 group-hover:bg-primary group-hover:text-white group-hover:border-primary transition-all">

                                        <Clock size={16} />
                                     </div>
                                     <div className="flex flex-col">
                                        <span className="text-xs font-black text-gray-900 group-hover:text-primary transition-colors">{log.event_type}</span>

                                        <span className="text-[10px] text-gray-400 uppercase font-bold tracking-tight">{log.ip_address}</span>
                                     </div>
                                  </div>
                                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-tighter">
                                     {format(new Date(log.created_at), 'MMM dd, HH:mm')}
                                  </span>
                               </div>
                             ))
                           )}
                        </div>
                     </div>
                     <div className="space-y-8">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-3 flex items-center gap-2">
                          <ShieldCheck size={14} /> Multi-Factor Protection
                        </h3>
                        <div className="p-8 bg-slate-900 rounded-[2.5rem] text-white space-y-6 relative overflow-hidden shadow-2xl">
                           <div className="absolute top-0 right-0 w-48 h-48 bg-primary/20 blur-[100px] rounded-full -mr-24 -mt-24" />
                           <div className="flex items-center gap-4 relative">
                              <div className="p-3 bg-primary rounded-2xl shadow-lg shadow-primary/30">
                                <Shield size={24} className="text-white" />
                              </div>
                              <h4 className="text-lg font-black uppercase tracking-tight italic">Fortify Your Account</h4>
                           </div>
                           <p className="text-xs text-slate-400 leading-relaxed font-medium uppercase tracking-tight">Enable two-factor authentication to ensure only you can access your academy flow dashboard.</p>
                           <button className="w-full py-4 bg-primary hover:bg-primary/90 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3 shadow-xl shadow-primary/20">

                             <Key size={16} /> Initialize 2FA Security
                           </button>
                        </div>
                     </div>
                  </div>
                </div>
              )}

              {/* BILLING TAB */}
              {activeTab === 'billing' && (
                <div className="p-6 md:p-10 space-y-10">
                   <div className="bg-gradient-to-br from-primary to-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl shadow-primary/10">
                     <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 blur-[100px] rounded-full -mr-32 -mt-32" />
                     <div className="flex items-start justify-between relative z-10">
                        <div className="space-y-3">
                           <p className="text-[10px] font-black uppercase tracking-[0.3em] text-primary-foreground/60 opacity-80">Subscription Status</p>
                           <h2 className="text-5xl font-black italic uppercase tracking-tighter leading-none">{academy?.subscription_plan ? `${academy.subscription_plan} Plan` : 'Standard Plan'}</h2>
                           <div className="flex items-center gap-3 mt-4">
                              <span className={`px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-bold uppercase border border-white/20 ${academy?.subscription_status === 'active' ? 'text-green-300' : 'text-white'}`}>
                                {academy?.subscription_status || 'Trial'}
                              </span>
                              {academy?.trial_expires_at && academy?.subscription_status === 'trial' && (
                                <p className="text-[11px] font-bold text-white uppercase tracking-tight opacity-90">
                                  Trial expires on {format(new Date(academy.trial_expires_at), 'MMM d, yyyy')}
                                </p>
                              )}
                           </div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-md p-5 rounded-3xl border border-white/20 shadow-inner">
                           <CreditCard size={32} />
                        </div>
                     </div>
                   </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                     <div className="p-8 border border-gray-100 rounded-3xl space-y-6 hover:shadow-xl transition-all group">
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                          <CreditCard size={14} /> Primary Payment Method
                        </h4>
                        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl group-hover:bg-white group-hover:ring-1 group-hover:ring-gray-100 transition-all">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-10 bg-white border border-gray-100 rounded-lg flex items-center justify-center font-black text-[10px] text-primary shadow-sm">VISA</div>
                              <div className="flex flex-col">
                                 <span className="text-sm font-black text-gray-900">Ending in 4242</span>
                                 <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">Exp: 12/26</span>
                              </div>
                           </div>
                           <button className="text-[11px] font-black text-primary uppercase hover:underline tracking-widest">Update</button>

                        </div>
                     </div>
                     <div className="p-8 border border-gray-100 rounded-3xl flex flex-col justify-center gap-4 bg-gray-50/30">
                        <div className="flex items-center gap-3">
                           <div className="p-2 bg-slate-900 rounded-xl text-white">
                             <RefreshCcw size={16} />
                           </div>
                           <p className="text-xs font-bold text-gray-700 uppercase tracking-tight">Modify your subscription or <br />access billing archive.</p>
                        </div>
                        <button 
                            onClick={handleManagePlan}
                            disabled={loading}
                            className="w-full py-4 bg-slate-900 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl shadow-slate-900/10 hover:bg-slate-800 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                         >
                            {loading && activeTab === 'billing' ? <Loader2 size={14} className="animate-spin" /> : null}
                            Manage Academy Plan
                         </button>
                     </div>
                  </div>
                </div>
              )}

              {/* NOTIFICATIONS TAB */}
              {activeTab === 'notifications' && (
                <div className="p-6 md:p-10 space-y-10">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     <ToggleCard 
                        icon={Mail} title="Email Alerts" desc="Daily activity and student reports" active={academyData.notification_prefs.email}
                        onToggle={() => setAcademyData({...academyData, notification_prefs: {...academyData.notification_prefs, email: !academyData.notification_prefs.email}})}
                     />
                     <ToggleCard 
                        icon={Smartphone} title="WhatsApp Sync" desc="Automated student fee reminders" active={academyData.notification_prefs.whatsapp}
                        onToggle={() => setAcademyData({...academyData, notification_prefs: {...academyData.notification_prefs, whatsapp: !academyData.notification_prefs.whatsapp}})}
                     />
                     <ToggleCard 
                        icon={Hash} title="SMS Gateway" desc="Critical emergency alert fallbacks" active={academyData.notification_prefs.sms}
                        onToggle={() => setAcademyData({...academyData, notification_prefs: {...academyData.notification_prefs, sms: !academyData.notification_prefs.sms}})}
                     />
                  </div>
                  <div className="pt-8 border-t border-gray-50 flex justify-end">
                     <button onClick={() => handleAcademyUpdate()} disabled={loading} className="flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-xl">
                        {loading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Save Preferences
                     </button>
                  </div>
                </div>
              )}

              {/* PREFERENCES TAB */}
              {activeTab === 'preferences' && (
                <div className="p-6 md:p-10 space-y-12">
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                      <div className="space-y-8">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-3 flex items-center gap-2">
                          <Globe size={14} /> Regional & Localization
                        </h3>
                        <div className="space-y-5">
                           <div className="space-y-2">
                             <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Timezone Control</label>
                             <select value={academyData.timezone} onChange={e => setAcademyData({...academyData, timezone: e.target.value})} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-black outline-none focus:bg-white transition-all">
                                <option value="Asia/Kolkata">IST (UTC+5:30) - Mumbai</option>
                                <option value="UTC">UTC (Universal Time)</option>
                                <option value="America/New_York">EST (New York)</option>
                             </select>
                           </div>
                           <div className="space-y-2">
                             <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Date Representation</label>
                             <select value={academyData.date_format} onChange={e => setAcademyData({...academyData, date_format: e.target.value})} className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-black outline-none focus:bg-white transition-all">
                                <option value="DD/MM/YYYY">DD/MM/YYYY (31/12/2024)</option>
                                <option value="MM/DD/YYYY">MM/DD/YYYY (12/31/2024)</option>
                             </select>
                           </div>
                        </div>
                      </div>
                      <div className="space-y-8">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-3 flex items-center gap-2">
                          <Download size={14} /> Data Portability
                        </h3>
                        <div className="p-8 bg-gray-50 rounded-[2.5rem] border border-gray-100 space-y-5">
                           <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-primary shadow-sm border border-gray-100">

                             <Database size={24} />
                           </div>
                           <p className="text-xs font-semibold text-gray-500 uppercase leading-relaxed tracking-tight">Generate a comprehensive CSV archive of your entire academy database including students, staff, and payments.</p>
                           <button className="w-full py-4 bg-white border border-gray-200 text-gray-900 font-black text-[11px] uppercase tracking-[0.2em] rounded-2xl hover:border-primary hover:text-primary transition-all shadow-sm">

                              <Download size={16} /> Export CSV Database
                           </button>
                        </div>
                      </div>
                   </div>
                   <div className="flex justify-end pt-8 border-t border-gray-50">
                      <button onClick={() => handleAcademyUpdate()} disabled={loading} className="flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-xl active:scale-95">
                        <RefreshCcw size={18} /> Sync All Settings
                      </button>
                   </div>
                </div>
              )}

              {/* INTEGRATIONS TAB */}
              {activeTab === 'integrations' && (
                <div className="p-6 md:p-10 space-y-12">
                  <form onSubmit={handleCalendlySave} className="space-y-12">
                    <div className="space-y-6">
                      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 pb-2 flex items-center gap-2">
                        <Key size={14} /> Calendly Integration Settings
                      </h3>
                      
                      {(role === 'Owner' || role === 'Admin') && (
                        <div className="space-y-4">
                          <p className="text-xs text-gray-500 uppercase leading-relaxed font-bold tracking-tight">
                            Configure organization-level Calendly URL for Round Robin scheduling or unified academy trial bookings.
                          </p>
                          <Input 
                            label="Calendly Organization Booking URL" 
                            value={calendlyOrgUrl} 
                            onChange={v => setCalendlyOrgUrl(v)} 
                            placeholder="https://calendly.com/your-academy"
                          />
                        </div>
                      )}

                      {role === 'Coach' && (
                        <div className="space-y-4">
                          <p className="text-xs text-gray-500 uppercase leading-relaxed font-bold tracking-tight">
                            Connect your personal Calendly scheduling link. This link will be used when bookings trials or demos with you.
                          </p>
                          <Input 
                            label="Personal Calendly Booking URL" 
                            value={calendlyLink} 
                            onChange={v => setCalendlyLink(v)} 
                            placeholder="https://calendly.com/your-name/demo"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-8 border-t border-gray-50">
                      <button disabled={loading} type="submit" className="flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-lg active:scale-95 disabled:opacity-50">
                        {loading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                        Save Integration
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* DOMAIN TAB */}
              {activeTab === 'domain' && (
                <div className="p-6 md:p-10 space-y-12">
                   <div className="space-y-10">
                      <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 blur-[100px] rounded-full -mr-24 -mt-24" />
                        <label className="text-[10px] font-black text-primary/60 uppercase tracking-[0.3em]">Active Workspace URL</label>
                        <div className="text-3xl font-black mt-4 flex items-center gap-4 italic tracking-tighter">
                           {academyData.slug || 'academy'}.academyflow.com
                           <div className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-colors cursor-pointer">
                              <ExternalLink size={20} className="text-primary/60" />
                           </div>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                           <PenTool size={14} /> Subdomain Management
                        </label>
                        <div className="flex flex-col md:flex-row gap-4">
                           <div className="flex-1 relative">
                              <input 
                                value={academyData.slug} 
                                onChange={e => setAcademyData({...academyData, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')})}
                                className="w-full pl-6 pr-44 py-4 bg-gray-50 border border-gray-100 rounded-2xl font-black text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all" 
                              />
                              <div className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 font-black text-[10px] uppercase tracking-widest bg-white px-3 py-1 rounded-lg border border-gray-100">.academyflow.com</div>
                           </div>
                           <button onClick={handleSlugUpdate} disabled={loading} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] hover:bg-slate-800 transition-all active:scale-95 shadow-xl shadow-slate-900/10">
                              Revise URL
                           </button>
                        </div>
                        <div className="flex items-start gap-4 p-6 bg-amber-50 rounded-3xl border border-amber-100">
                           <div className="p-2 bg-amber-100 rounded-xl">
                              <AlertTriangle size={20} className="text-amber-600" />
                           </div>
                           <div className="space-y-1">
                              <p className="text-xs font-black text-amber-700 uppercase tracking-tight">Critical Domain Action</p>
                              <p className="text-[11px] font-bold text-amber-600 uppercase leading-relaxed tracking-tight opacity-80">
                                 Changing your workspace URL will immediately invalidate all current staff sessions. Every team member must re-authenticate using the new address.
                              </p>
                           </div>
                        </div>
                      </div>
                   </div>
                </div>
              )}

              {/* DANGER ZONE TAB */}
              {activeTab === 'danger' && (
                <div className="p-6 md:p-10">
                   <div className="p-10 border-2 border-red-100 rounded-[3rem] bg-red-50/20 space-y-12">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-10 border-b border-red-50">
                         <div className="space-y-2">
                            <div className="flex items-center gap-2 text-red-600">
                               <RefreshCcw size={16} />
                               <h4 className="text-sm font-black uppercase tracking-widest">Wipe Operational Data</h4>
                            </div>
                            <p className="text-xs text-red-500/70 font-bold uppercase leading-relaxed max-w-md">Permanently delete all students, payments, attendance logs, and leads. Your core account settings and staff list will remain intact.</p>
                         </div>
                         <button onClick={() => handleDangerAction('reset')} className="px-8 py-3 bg-white border border-red-200 text-red-600 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-red-600 hover:text-white transition-all shadow-sm">Execute Reset</button>
                      </div>
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                         <div className="space-y-2">
                            <div className="flex items-center gap-2 text-red-600">
                               <Trash2 size={16} />
                               <h4 className="text-sm font-black uppercase tracking-widest">Terminate AcademyFlow</h4>
                         </div>
                            <p className="text-xs text-red-500/70 font-bold uppercase leading-relaxed max-w-md">Deactivate this entire organization and permanently scrub all data from our cloud infrastructure. This cannot be reversed.</p>
                         </div>
                         <button onClick={() => handleDangerAction('delete')} className="px-8 py-3 bg-red-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-red-700 transition-all shadow-xl shadow-red-200">Terminate Academy</button>
                      </div>
                   </div>
                </div>
              )}

            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Staff Management Modal */}
      <AnimatePresence>
        {showStaffModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md" data-lenis-prevent>
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="px-10 py-8 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-primary rounded-2xl shadow-lg shadow-primary/20">
                    <UserPlus size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight italic">{editingStaff ? 'Modify Staff' : 'Onboard Team Member'}</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Configure access and roles</p>
                  </div>
                </div>
                <button onClick={() => setShowStaffModal(false)} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-all"><Trash2 size={20} /></button>
              </div>
              
              <form onSubmit={handleStaffSubmit} className="flex-1 overflow-y-auto p-10 space-y-8 custom-scrollbar" data-lenis-prevent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="md:col-span-2">
                    <Input label="Display Name *" value={staffFormData.full_name} onChange={v => setStaffFormData({...staffFormData, full_name: v})} required />
                  </div>
                  <div>
                    <Input label="System ID (Username) *" disabled={!!editingStaff} value={staffFormData.username} onChange={v => setStaffFormData({...staffFormData, username: v.toLowerCase().replace(/[^a-z0-9_]/g, '')})} required />
                  </div>
                  {!editingStaff && (
                    <div>
                      <Input label="Initial Password *" type="password" value={staffFormData.password} onChange={v => setStaffFormData({...staffFormData, password: v})} required />
                    </div>
                  )}
                  <div>
                    <Input label="Communication Email" type="email" value={staffFormData.email} onChange={v => setStaffFormData({...staffFormData, email: v})} />
                  </div>
                  <div>
                    <Input label="Contact Number" value={staffFormData.phone} onChange={v => setStaffFormData({...staffFormData, phone: v})} />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1 block">Account Privileges</label>
                    <select 
                      value={staffFormData.role} 
                      onChange={e => setStaffFormData({...staffFormData, role: e.target.value as Staff['role']})}
                      className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl font-black text-sm outline-none focus:bg-white transition-all"
                    >
                      <option value="Coach">Standard Coach</option>
                      <option value="Admin">Full Administrator</option>
                      <option value="Sales Person">Sales Specialist</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-6 pt-8 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">Module Granularity</label>
                    <span className="text-[9px] font-black text-primary uppercase tracking-tighter bg-primary/10 px-2 py-0.5 rounded">Customizable</span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-5 bg-gray-50 rounded-[2.5rem] border border-gray-100">
                    {MODULES.map(module => (
                      <button
                        key={module} type="button"
                        onClick={() => setStaffFormData(prev => ({
                          ...prev,
                          permissions: prev.permissions.includes(module) ? prev.permissions.filter(m => m !== module) : [...prev.permissions, module]
                        }))}
                        className={`px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-tight border transition-all flex items-center justify-between ${
                          staffFormData.permissions.includes(module) ? 'bg-primary border-primary text-white shadow-md shadow-primary/20' : 'bg-white border-gray-100 text-gray-400 hover:border-primary/20'
                        }`}
                      >
                        {module}
                        {staffFormData.permissions.includes(module) && <ShieldCheck size={12} />}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              <div className="p-10 border-t border-gray-50 bg-gray-50/30 flex gap-4">
                <button type="button" onClick={() => setShowStaffModal(false)} className="flex-1 py-4 bg-white border border-gray-200 text-gray-900 font-black text-[11px] uppercase tracking-widest rounded-2xl hover:bg-gray-100 transition-all">Cancel</button>
                <button type="submit" onClick={handleStaffSubmit} className="flex-[2] py-4 bg-slate-900 text-white font-black text-[11px] uppercase tracking-[0.2em] rounded-2xl hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20 active:scale-95">
                   {loading ? <Loader2 size={18} className="animate-spin mx-auto" /> : editingStaff ? 'Commit Changes' : 'Grant Team Access'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Image Cropper Overlay */}
      {cropModal && (
        <ImageCropper 
          image={cropModal.image}
          onCropComplete={handleCropComplete}
          onCancel={() => setCropModal(null)}
          aspectRatio={cropModal.type === 'logo' ? 1 : 1}
          circular={cropModal.type === 'favicon'}
          targetWidth={cropModal.type === 'logo' ? 200 : 32}
          targetHeight={cropModal.type === 'logo' ? 200 : 32}
          saveLabel={cropModal.type === 'logo' ? 'Save Academy Logo' : 'Save Favicon'}
        />
      )}
    </div>
  );
};


// --- Sub-components ---

const Input: React.FC<{ label: string; value?: string; onChange?: (v: string) => void; disabled?: boolean; type?: string; placeholder?: string; required?: boolean }> = ({ label, value, onChange, disabled, type = 'text', placeholder, required }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">{label}</label>
    <input
      type={type} value={value} onChange={e => onChange?.(e.target.value)} disabled={disabled} placeholder={placeholder} required={required}
      className={`w-full px-5 py-4 rounded-2xl font-black text-sm outline-none transition-all border ${
        disabled ? 'bg-gray-50/50 border-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-50 border-gray-100 text-gray-900 focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary/20'
      }`}

    />
  </div>
);

const ToggleCard: React.FC<{ icon: any; title: string; desc: string; active: boolean; onToggle: () => void }> = ({ icon: Icon, title, desc, active, onToggle }) => (
  <button onClick={onToggle} type="button" className={`p-6 rounded-[2rem] border transition-all text-left flex items-start gap-4 relative group ${active ? 'bg-primary/5 border-primary/10 shadow-lg shadow-primary/5' : 'bg-white border-gray-100 hover:border-gray-200 hover:shadow-md'}`}>
    <div className={`p-3.5 rounded-2xl shrink-0 transition-all ${active ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-gray-50 text-gray-400 group-hover:bg-primary/10 group-hover:text-primary'}`}>
       <Icon size={22} />
    </div>
    <div className="flex-1 pr-6">
       <h4 className={`text-sm font-black uppercase tracking-tight ${active ? 'text-primary' : 'text-gray-900'}`}>{title}</h4>
       <p className="text-[10px] text-gray-500 font-bold uppercase mt-1 leading-relaxed tracking-tight">{desc}</p>
    </div>
    <div className={`w-10 h-5 rounded-full relative transition-all mt-1 ${active ? 'bg-primary' : 'bg-gray-200'}`}>
       <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${active ? 'right-1' : 'left-1'}`} />
    </div>
  </button>
);


export default SettingsPage;
