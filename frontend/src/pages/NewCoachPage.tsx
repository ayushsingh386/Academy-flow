import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Info, Check, X, Shield, Key, MapPin } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface Branch {
  id: string;
  name: string;
}

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Puducherry"
];

const CITIES_BY_STATE: Record<string, string[]> = {
  "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi-Dharwad", "Belagavi", "Shivamogga", "Davanagere", "Kalaburagi"],
  "Maharashtra": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Aurangabad", "Solapur", "Kalyan-Dombivli", "Navi Mumbai"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Vellore", "Erode", "Thoothukudi"],
  "Delhi": ["New Delhi", "North Delhi", "South Delhi", "West Delhi", "East Delhi", "Dwarka", "Rohini"],
  "Telangana": ["Hyderabad", "Warangal", "Nizamabad", "Khammam", "Karimnagar", "Ramagundam", "Secunderabad"],
  "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Tirupati", "Kakinada", "Rajahmundry", "Kurnool"],
  "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Darjeeling", "Kharagpur", "Bardhaman"],
  "Uttar Pradesh": ["Lucknow", "Kanpur", "Noida", "Ghaziabad", "Agra", "Varanasi", "Meerut", "Prayagraj", "Bareilly", "Aligarh"],
  "Gujarat": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Gandhinagar", "Anand", "Navsari"],
  "Rajasthan": ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Bikaner", "Ajmer", "Bhilwara", "Alwar", "Sikar"],
  "Kerala": ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam", "Alappuzha", "Palakkad", "Kannur"]
};

const VALID_SPECIALIZATIONS = ['Beginner Specialist', 'Intermediate', 'FIDE Rated', 'Grandmaster'];

/* ─── Shared styling ─── */
const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400";
const selectCls = `${inputCls} cursor-pointer`;
const labelCls = "text-xs font-bold text-slate-700 tracking-wide";

const NewCoachPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [branches, setBranches] = useState<Branch[]>([]);

  // General
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | ''>('');
  const [email, setEmail] = useState('');
  const [phonePrefix, setPhonePrefix] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [availableStartTime, setAvailableStartTime] = useState('06:00');
  const [availableEndTime, setAvailableEndTime] = useState('21:00');
  const [branchId, setBranchId] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Role
  const [role, setRole] = useState<'Admin' | 'Manager' | 'Coach' | 'Student'>('Coach');

  // Credentials
  const [username, setUsername] = useState('');
  const [useEmailSignInLink, setUseEmailSignInLink] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [country, setCountry] = useState('India');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [manualCity, setManualCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  // Success
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const loadDetails = async () => {
      try {
        setLoading(true);
        const branchesData = await fetchWithAuth('/branches');
        setBranches(Array.isArray(branchesData) ? branchesData : []);

        if (id) {
          const coach = await fetchWithAuth(`/coaches/${id}`);
          if (coach) {
            setFirstName(coach.first_name || '');
            setMiddleName(coach.middle_name || '');
            setLastName(coach.last_name || '');
            if (!coach.first_name && !coach.last_name && coach.name) {
              const nameParts = coach.name.split(' ');
              setFirstName(nameParts[0] || '');
              if (nameParts.length > 2) {
                setMiddleName(nameParts[1] || '');
                setLastName(nameParts.slice(2).join(' ') || '');
              } else {
                setLastName(nameParts.slice(1).join(' ') || '');
              }
            }
            setDob(coach.dob || '');
            setGender((coach.gender as any) || '');
            setEmail(coach.email || '');
            if (coach.phone) {
              const match = coach.phone.match(/^(\+\d+)\s+(.*)$/);
              if (match) { setPhonePrefix(match[1]); setPhoneNumber(match[2]); }
              else setPhoneNumber(coach.phone);
            }
            setSpecialization(coach.specialization || '');
            setExperienceYears(coach.experience_years !== undefined && coach.experience_years !== null ? String(coach.experience_years) : '');
            setBranchId(coach.branch_id || '');
            setIsActive(coach.is_active !== false);
            setRole((coach.role as any) || 'Coach');
            setUsername(coach.username || '');
            setUseEmailSignInLink(false);
            setAddressLine1(coach.address_line1 || '');
            setAddressLine2(coach.address_line2 || '');
            setCountry(coach.country || 'India');
            setProvince(coach.province || '');
            const isPresetCity = coach.province && CITIES_BY_STATE[coach.province]?.includes(coach.city);
            if (coach.city) {
              if (isPresetCity) setCity(coach.city);
              else { setCity('other_manual'); setManualCity(coach.city); }
            }
            setPostcode(coach.postcode || '');
            setLatitude(coach.latitude || '');
            setLongitude(coach.longitude || '');
          } else {
            toast('Coach not found.', 'error');
            navigate('/coaches');
          }
        }
      } catch (err: any) {
        toast(err.message || 'Failed to load details.', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [id, navigate, toast]);

  useEffect(() => {
    if (!showSuccessModal) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setShowSuccessModal(false); navigate('/coaches'); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [showSuccessModal, navigate]);

  const handleProvinceChange = (val: string) => { setProvince(val); setCity(''); setManualCity(''); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) { toast('First Name is required.', 'error'); return; }
    if (!lastName.trim()) { toast('Last Name is required.', 'error'); return; }
    if (!email.trim()) { toast('Email is required.', 'error'); return; }
    if (!username.trim()) { toast('Username is required.', 'error'); return; }

    if (!id && !useEmailSignInLink) {
      if (!password) { toast('Password is required for credentials login.', 'error'); return; }
      if (password !== confirmPassword) { toast('Passwords do not match.', 'error'); return; }
      if (password.length < 6) { toast('Password must be at least 6 characters.', 'error'); return; }
    }
    if (id && password) {
      if (password !== confirmPassword) { toast('Passwords do not match.', 'error'); return; }
      if (password.length < 6) { toast('Password must be at least 6 characters.', 'error'); return; }
    }

    const hasAnyAddress = addressLine1 || addressLine2 || province || city || postcode || latitude || longitude;
    if (hasAnyAddress) {
      if (!country.trim() || !city.trim()) { toast('If entering address details, Country and City are required.', 'error'); return; }
      if (city === 'other_manual' && !manualCity.trim()) { toast('Please enter city name manually.', 'error'); return; }
    }

    setSaving(true);
    const contactNumber = phoneNumber.trim() ? `${phonePrefix} ${phoneNumber.trim()}` : null;
    const finalCity = city === 'other_manual' ? manualCity.trim() : city;

    const payload = {
      first_name: firstName.trim(), middle_name: middleName.trim() || null, last_name: lastName.trim(),
      email: email.trim().toLowerCase(), phone: contactNumber,
      specialization: specialization || null, experience_years: experienceYears ? parseInt(experienceYears) : 0,
      available_start_time: availableStartTime || undefined, available_end_time: availableEndTime || undefined,
      branch_id: branchId || null, role, username: username.trim().toLowerCase(),
      password: password || undefined, dob: dob || null, gender: gender || null,
      address_line1: addressLine1.trim() || null, address_line2: addressLine2.trim() || null,
      country: country.trim() || null, province: province.trim() || null, city: finalCity || null,
      postcode: postcode.trim() || null, latitude: latitude.trim() || null, longitude: longitude.trim() || null,
    };

    try {
      if (id) {
        await fetchWithAuth(`/coaches/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        setSuccessMessage('Coach profile updated successfully');
      } else {
        await fetchWithAuth('/coaches', { method: 'POST', body: JSON.stringify(payload) });
        setSuccessMessage('Coach profile created successfully');
      }
      setShowSuccessModal(true);
    } catch (err: any) {
      toast(err.message || 'Failed to save coach profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-semibold animate-pulse">Loading coach details...</p>
        </div>
      </div>
    );
  }

  const citiesPresetList = province && CITIES_BY_STATE[province] ? CITIES_BY_STATE[province] : [];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-8">
      {/* Back */}
      <button onClick={() => navigate('/coaches')} className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer">
        <ChevronLeft size={15} /> Back
      </button>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 border-t-4 border-t-primary p-5 sm:p-6">
        <h1 className="text-xl font-extrabold text-primary tracking-tight">{id ? 'Edit Coach Profile' : 'Add New Coach'}</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">Keep coach setup clean and consistent with the upgraded product-wide form experience.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">

        {/* ── Personal Info ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-4">
          {/* Row 1: First · Middle · Last (3 cols) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>First Name <span className="text-rose-500">*</span></label>
              <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First Name *" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Middle Name</label>
              <input type="text" value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Middle Name" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Last Name <span className="text-rose-500">*</span></label>
              <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last Name *" className={inputCls} />
            </div>
          </div>

          {/* Row 2: DOB · Gender (2 cols) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Date of Birth</label>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={`${inputCls} text-slate-700`} placeholder="DD/MM/YYYY" />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Gender <span className="text-rose-500">*</span></label>
              <select value={gender} onChange={(e) => setGender(e.target.value as any)} className={selectCls}>
                <option value="">Select...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Row 3: Username · Email (same row) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Login Username <span className="text-rose-500">*</span></label>
              <input type="text" required value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} placeholder="magnus.carlsen" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Email Address <span className="text-rose-500">*</span></label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="coach@academy.com" className={inputCls} />
            </div>
          </div>

          {/* Row 4: Phone · Active toggle (2 cols) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Phone Number <span className="text-rose-500">*</span></label>
              <div className="flex gap-2">
                <select value={phonePrefix} onChange={(e) => setPhonePrefix(e.target.value)} className="px-3 py-2.5 bg-white border border-slate-200 rounded-xl font-semibold text-sm outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary/30 transition-all cursor-pointer w-24 shrink-0">
                  <option value="+91">+91</option>
                  <option value="+1">+1</option>
                  <option value="+44">+44</option>
                  <option value="+971">+971</option>
                  <option value="+61">+61</option>
                  <option value="+65">+65</option>
                </select>
                <input type="text" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))} placeholder="9876543210" className={`flex-1 ${inputCls}`} />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Account Active</label>
              <div className="flex items-center gap-3 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-700">Coaches can be archived safely without removing their records.</p>
                </div>
                <button type="button" onClick={() => setIsActive(!isActive)} className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all shrink-0 cursor-pointer ${isActive ? 'bg-primary border-primary' : 'border-slate-300 bg-white'}`}>
                  {isActive && <Check size={12} className="text-white" strokeWidth={3} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Specialization + Schedule ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-4">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest flex items-center gap-2 pb-2 border-b border-slate-100">
            <Shield size={14} className="text-primary" /> Professional Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Specialization</label>
              <select value={specialization} onChange={(e) => setSpecialization(e.target.value)} className={selectCls}>
                <option value="">— Select —</option>
                {VALID_SPECIALIZATIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Experience Years</label>
              <input type="number" min="0" max="60" value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} placeholder="e.g. 5" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Allocated Branch</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={selectCls}>
                <option value="">— Select Branch —</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Default Available Start Time</label>
              <input type="time" value={availableStartTime} onChange={(e) => setAvailableStartTime(e.target.value)} className={`${inputCls} text-slate-700`} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Default Available End Time</label>
              <input type="time" value={availableEndTime} onChange={(e) => setAvailableEndTime(e.target.value)} className={`${inputCls} text-slate-700`} />
            </div>
          </div>
        </div>

        {/* ── Role ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-3">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest pb-2 border-b border-slate-100">Roles</h3>
          <div className="flex flex-wrap gap-2">
            {(['Admin', 'Manager', 'Coach', 'Student'] as const).map((r) => {
              const sel = role === r;
              return (
                <button key={r} type="button" onClick={() => setRole(r)}
                  className={`px-5 py-2 border rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    sel ? 'bg-primary border-primary text-white shadow-sm shadow-primary/20' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Credentials ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-4">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest flex items-center gap-2 pb-2 border-b border-slate-100">
            <Key size={14} className="text-primary" /> Credentials Access
          </h3>

          {!id && (
            <label onClick={() => setUseEmailSignInLink(!useEmailSignInLink)} className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-100 rounded-xl select-none cursor-pointer">
              <div className="pt-0.5 shrink-0">
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${useEmailSignInLink ? 'border-primary bg-primary' : 'border-slate-300 bg-white'}`}>
                  {useEmailSignInLink && <Check size={12} className="text-white" strokeWidth={3} />}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">Email sign-in link (they set their own password)</p>
                <p className="text-[11px] text-slate-400 font-medium mt-0.5">A one-time sign-in link will be emailed so they can set their password.</p>
              </div>
            </label>
          )}

          {(!id && !useEmailSignInLink) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelCls}>Login Password <span className="text-rose-500">*</span></label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls}>Confirm Password <span className="text-rose-500">*</span></label>
                <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
              </div>
            </div>
          )}

          {id && (
            <div className="space-y-3">
              <div className="p-3 bg-amber-50/50 border border-amber-100 rounded-xl text-[11px] font-semibold text-amber-800 flex items-center gap-2">
                <Info size={13} className="shrink-0" /> Leave blank if you do not want to modify the password.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={labelCls}>Update Password</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className={inputCls} />
                </div>
                <div className="space-y-1.5">
                  <label className={labelCls}>Confirm New Password</label>
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" className={inputCls} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Address ── */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-100/40 p-5 sm:p-6 space-y-4">
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest flex items-center gap-2 pb-2 border-b border-slate-100">
            <MapPin size={14} className="text-primary" /> Address
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Address Line 1</label>
              <input type="text" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="e.g. 42, MG Road" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Address Line 2</label>
              <input type="text" value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} placeholder="Flat / Floor / Building (optional)" className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Country</label>
              <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Province / Region</label>
              {country.toLowerCase() === 'india' ? (
                <select value={province} onChange={(e) => handleProvinceChange(e.target.value)} className={selectCls}>
                  <option value="">Select Province / Region</option>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              ) : (
                <input type="text" value={province} onChange={(e) => setProvince(e.target.value)} placeholder="Province or Region" className={inputCls} />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>City / Municipality</label>
              {country.toLowerCase() === 'india' && citiesPresetList.length > 0 ? (
                <select value={city} onChange={(e) => { setCity(e.target.value); if (e.target.value !== 'other_manual') setManualCity(''); }} className={selectCls}>
                  <option value="">Select City</option>
                  {citiesPresetList.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value="other_manual">Other / Enter manually...</option>
                </select>
              ) : (
                <input type="text" value={city === 'other_manual' ? '' : city} onChange={(e) => setCity(e.target.value)} placeholder={province ? "Enter city name" : "Select Province / Region first"} className={inputCls} />
              )}
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Postcode</label>
              <input type="text" value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="e.g. 560001" className={inputCls} />
            </div>
          </div>

          {city === 'other_manual' && (
            <div className="space-y-1.5">
              <label className={labelCls}>Enter City Name Manually <span className="text-rose-500">*</span></label>
              <input type="text" required value={manualCity} onChange={(e) => setManualCity(e.target.value)} placeholder="Enter city" className={inputCls} />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelCls}>Latitude <span className="text-slate-400 font-medium text-[10px]">(optional)</span></label>
              <input type="text" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="e.g. 12.9716" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className={labelCls}>Longitude <span className="text-slate-400 font-medium text-[10px]">(optional)</span></label>
              <input type="text" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="e.g. 77.5946" className={inputCls} />
            </div>
          </div>

          <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
            <Info size={12} className="text-slate-400 shrink-0" />
            If you enter any address field, please fill at least <strong>Country</strong> and <strong>City</strong>. Postcode, Province, and Lat/Lng are optional.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-1 pb-4">
          <button type="button" onClick={() => navigate('/coaches')} disabled={saving} className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm rounded-full transition-all cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2.5 bg-primary hover:bg-primary/95 text-white font-bold text-sm rounded-full transition-all shadow-md shadow-primary/20 cursor-pointer flex items-center gap-2">
            {saving ? 'Saving...' : id ? 'Save Changes' : 'Create Coach'}
          </button>
        </div>
      </form>

      {/* Success Dialog */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl p-6 sm:p-8 border-t-8 border-t-emerald-500 relative animate-in zoom-in-95 duration-200">
            <button type="button" onClick={() => { setShowSuccessModal(false); navigate('/coaches'); }} className="absolute right-5 top-5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">
              <X size={18} />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><Check size={22} strokeWidth={3} /></div>
              <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">Success</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-3">Success</h3>
            <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 text-sm font-semibold text-slate-700 mt-3 leading-relaxed">{successMessage}</div>
            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => { setShowSuccessModal(false); navigate('/coaches'); }} className="px-5 py-2.5 bg-primary hover:bg-primary/95 text-white rounded-full font-bold text-sm shadow-md transition-all cursor-pointer">Got it</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewCoachPage;
