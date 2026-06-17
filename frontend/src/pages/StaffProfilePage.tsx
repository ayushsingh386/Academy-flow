import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ChevronLeft, Mail, Phone, Calendar, User, Sun, 
  MapPin, Shield, Users, UserCheck, Clock, Loader2, ArrowRight 
} from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';


interface StaffData {
  id: string;
  name: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  username: string;
  email: string;
  phone?: string;
  role?: string;
  dob?: string;
  gender?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  province?: string;
  country?: string;
  postcode?: string;
  is_archived?: boolean;
  created_at?: string;
  updated_at?: string;
}

const StaffProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [staff, setStaff] = useState<StaffData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStaffData = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const response = await fetchWithAuth(`/coaches/${id}`);
        setStaff(response);
      } catch (err: unknown) {
        toast(err instanceof Error ? err.message : 'Failed to load profile details', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadStaffData();
  }, [id, toast]);

  const getInitials = (nameStr?: string) => {
    if (!nameStr) return '?';
    const parts = nameStr.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
    }
    return nameStr.charAt(0).toUpperCase();
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      // Handles standard ISO dates or simple YYYY-MM-DD
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="p-20 text-center flex flex-col items-center gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-purple-600" />
        <p className="text-slate-500 font-bold text-sm tracking-tight">Loading Profile Details...</p>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="p-20 text-center">
        <div className="text-rose-500 font-bold text-lg">Staff record not found.</div>
        <button 
          onClick={() => navigate(-1)} 
          className="mt-4 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-xs transition-all"
        >
          Go Back
        </button>
      </div>
    );
  }

  const isManager = staff.role?.toLowerCase() === 'manager' || staff.role?.toLowerCase() === 'admin';
  const directoryPath = isManager ? '/managers' : '/coaches';
  const directoryLabel = isManager ? 'Managers' : 'Coaches';
  const editPath = isManager ? `/managers/${staff.id}/edit` : `/coaches/${staff.id}/edit`;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Back breadcrumb bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(directoryPath)}
          className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 hover:text-slate-900 transition-all text-xs font-bold shadow-sm"
        >
          <ChevronLeft size={14} /> Back
        </button>
      </div>

      {/* Profile Name & Header Card */}
      <div className="bg-white rounded-[2rem] border border-slate-100 border-t-4 border-t-purple-600 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-purple-600 uppercase tracking-widest block">Profile</span>
          <h1 className="text-3xl font-extrabold text-purple-700 tracking-tight leading-none">{staff.name}</h1>
          <p className="text-sm font-semibold text-slate-400">@{staff.username}</p>
        </div>
        <div>
          <Link
            to={editPath}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-white hover:bg-slate-50 text-purple-700 hover:text-purple-900 font-bold text-xs border border-purple-200 rounded-xl shadow-sm transition-all"
          >
            Edit profile <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Hero card with banner & avatar overlay */}
      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
        {/* Purple Banner */}
        <div className="h-36 bg-gradient-to-r from-purple-500 to-indigo-600 w-full relative" />
        
        {/* Avatar, Username & Badge overlay */}
        <div className="flex flex-col sm:flex-row sm:items-end gap-5 px-8 pb-6 relative">
          <div className="relative mt-[-3rem] w-24 h-24 rounded-[1.8rem] bg-white shadow-lg border border-slate-100 flex items-center justify-center shrink-0">
            <span className="text-3xl font-bold text-slate-800">{getInitials(staff.name)}</span>
            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-4 border-white shadow-sm" />
          </div>
          <div className="flex-1 pb-1">
            <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">{staff.name}</h2>
            <p className="text-sm font-semibold text-slate-400">@{staff.username}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-purple-700 border border-purple-100 rounded-full text-[10px] font-bold uppercase tracking-wider">
                {isManager ? <Users size={12} /> : <UserCheck size={12} />}
                {staff.role || (isManager ? 'Manager' : 'Coach')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed panels in grid layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column details (col-span-2) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Contact Information */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-4">
              <Mail size={16} className="text-purple-600" /> Contact Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                  <Mail size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Email Address</p>
                  <p className="font-bold text-slate-800 text-sm select-all">{staff.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                  <Phone size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Phone Number</p>
                  <p className="font-bold text-slate-800 text-sm select-all">{staff.phone || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Personal Details */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-4">
              <User size={16} className="text-purple-600" /> Personal Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                  <Calendar size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Date of Birth</p>
                  <p className="font-bold text-slate-800 text-sm">{formatDate(staff.dob)}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                  <User size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Gender</p>
                  <p className="font-bold text-slate-800 text-sm uppercase">{staff.gender || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                  <Sun size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Account Status</p>
                  <div className="mt-1">
                    {!staff.is_archived ? (
                      <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[10px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Archived
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Address details */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-4">
              <MapPin size={16} className="text-purple-600" /> Address
            </h3>
            {staff.address_line1 || staff.address_line2 || staff.city || staff.province || staff.country || staff.postcode ? (
              <div className="space-y-1 text-slate-700 font-semibold text-sm leading-relaxed max-w-xl">
                {staff.address_line1 && <p>{staff.address_line1}</p>}
                {staff.address_line2 && <p>{staff.address_line2}</p>}
                {(staff.city || staff.province || staff.postcode) && (
                  <p>
                    {[staff.city, staff.province].filter(Boolean).join(', ')}
                    {staff.postcode && ` - ${staff.postcode}`}
                  </p>
                )}
                {staff.country && <p>{staff.country}</p>}
              </div>
            ) : (
              <p className="text-slate-400 italic text-sm">No address details recorded.</p>
            )}
          </div>

        </div>

        {/* Right column sidebar details (col-span-1) */}
        <div className="space-y-6">
          
          {/* System Information */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-4">
              <Shield size={16} className="text-purple-600" /> System Information
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-slate-100/50">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Clock size={12} /> User ID
                </span>
                <span className="font-bold text-slate-800 text-xs font-mono select-all">#{staff.id.substring(0, 8)}</span>
              </div>
              <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-slate-100/50">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Calendar size={12} /> Joined On
                </span>
                <span className="font-bold text-slate-800 text-xs">{formatDate(staff.created_at)}</span>
              </div>
              <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-slate-100/50">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Calendar size={12} /> Last Updated
                </span>
                <span className="font-bold text-slate-800 text-xs">{formatDate(staff.updated_at || staff.created_at)}</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest flex items-center gap-2 border-b border-slate-50 pb-4">
              <Sun size={16} className="text-purple-600" /> Quick Actions
            </h3>
            <div className="flex flex-col gap-3">
              <Link
                to={editPath}
                className="w-full py-3.5 px-4 bg-purple-50 hover:bg-purple-100/80 text-purple-700 font-bold text-xs uppercase tracking-wider rounded-2xl transition-all border border-purple-100 flex items-center justify-between group"
              >
                <span>Edit profile</span>
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <Link
                to={directoryPath}
                className="w-full py-3.5 px-4 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-2xl transition-all border border-slate-100 flex items-center justify-between group"
              >
                <span>View All {directoryLabel}</span>
                <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default StaffProfilePage;
