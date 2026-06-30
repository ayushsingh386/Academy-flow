import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronDown } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useNavigate } from 'react-router-dom';
import { CustomDatePicker } from '../components/ui/DatePicker';

const AddStudentPage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dob: '',
    gender: 'Male',
    username: '',
    email: '',
    phoneCode: '+91',
    phone: '',
    isActive: true,
    role: 'STUDENT',
    useEmailLink: true,
    password: '',
    confirmPassword: '',
    addressLine1: '',
    addressLine2: '',
    country: 'India',
    province: '',
    city: '',
    postcode: '',
    latitude: '',
    longitude: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const n = { ...prev };
        delete n[field];
        return n;
      });
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.firstName.trim()) errs.firstName = 'First name is required';
    if (!formData.lastName.trim()) errs.lastName = 'Last name is required';
    if (!formData.username.trim()) errs.username = 'Login username is required';
    else if (formData.username.length < 3) errs.username = 'Username must be at least 3 characters';
    
    if (!formData.email.trim()) errs.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) errs.email = 'Enter a valid email address';

    if (!formData.phone.trim()) errs.phone = 'Phone number is required';
    else if (!/^\d{7,15}$/.test(formData.phone.trim().replace(/\D/g, ''))) errs.phone = 'Enter a valid 7-15 digit phone number';

    if (!formData.useEmailLink) {
      if (!formData.password) errs.password = 'Password is required';
      else if (formData.password.length < 6) errs.password = 'Password must be at least 6 characters';
      if (formData.password !== formData.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast('Please fix the highlighted errors in the form.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const fullName = [formData.firstName, formData.middleName, formData.lastName].filter(Boolean).join(' ');
      const fullPhone = `${formData.phoneCode}${formData.phone.replace(/\D/g, '')}`;

      await fetchWithAuth('/students', {
        method: 'POST',
        body: JSON.stringify({
          name: fullName,
          parent_name: 'Parent',
          phone: fullPhone,
          email: formData.email.trim().toLowerCase(),
          age: 10,
          level: 'Beginner',
          rating: 800,
          username: formData.username.trim(),
          password: !formData.useEmailLink ? formData.password : undefined,
          is_active: formData.isActive,
          address: {
            line1: formData.addressLine1,
            line2: formData.addressLine2,
            country: formData.country,
            province: formData.province,
            city: formData.city,
            postcode: formData.postcode,
            lat: formData.latitude,
            lng: formData.longitude
          }
        })
      });

      toast('Student created successfully!', 'success');
      navigate('/students');
    } catch (err: unknown) {
      toast(err instanceof Error ? err.message : 'Failed to create student.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 sm:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6 pb-24">
        {/* Top Back Button matching Screenshot 1 */}
        <motion.button
          whileHover={{ x: -3 }}
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={() => navigate('/students')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
        >
          <ChevronLeft size={16} /> Back
        </motion.button>

        {/* Header Card matching Screenshot 1 */}
        <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600">
          <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">Add Student</h1>
          <p className="text-xs font-semibold text-slate-500 mt-2">
            Capture student information, access details, and address data in one clean workflow.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ── Personal Info Card matching Screenshot 1 ── */}
          <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="First Name *"
                  value={formData.firstName}
                  onChange={e => handleChange('firstName', e.target.value)}
                  className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all placeholder:text-slate-400 ${
                    errors.firstName ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                  }`}
                />
                {errors.firstName && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.firstName}</p>}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Middle Name</label>
                <input
                  type="text"
                  placeholder="Middle Name"
                  value={formData.middleName}
                  onChange={e => handleChange('middleName', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Last Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Last Name *"
                  value={formData.lastName}
                  onChange={e => handleChange('lastName', e.target.value)}
                  className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all placeholder:text-slate-400 ${
                    errors.lastName ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                  }`}
                />
                {errors.lastName && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.lastName}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <CustomDatePicker
                label="Date of Birth"
                placeholder="DD/MM/YYYY"
                value={formData.dob}
                onChange={val => handleChange('dob', val)}
              />

              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formData.gender}
                    onChange={e => handleChange('gender', e.target.value)}
                    className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800 appearance-none cursor-pointer"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <ChevronDown size={16} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Credentials & Contact Card matching Screenshot 2 ── */}
          <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-700">
                Login Username <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder=""
                value={formData.username}
                onChange={e => handleChange('username', e.target.value)}
                className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all ${
                  errors.username ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                }`}
              />
              {errors.username && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.username}</p>}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-slate-700">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                placeholder=""
                value={formData.email}
                onChange={e => handleChange('email', e.target.value)}
                className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all ${
                  errors.email ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                }`}
              />
              {errors.email && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.email}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Phone Number */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-3">
                  <div className="relative w-28 shrink-0">
                    <select
                      value={formData.phoneCode}
                      onChange={e => handleChange('phoneCode', e.target.value)}
                      className="w-full px-4 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all appearance-none cursor-pointer"
                    >
                      <option value="+91">+91</option>
                      <option value="+1">+1</option>
                      <option value="+44">+44</option>
                      <option value="+971">+971</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ChevronDown size={14} />
                    </div>
                  </div>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={formData.phone}
                    onChange={e => handleChange('phone', e.target.value)}
                    className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all placeholder:text-slate-300 font-mono ${
                      errors.phone ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                    }`}
                  />
                </div>
                {errors.phone && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.phone}</p>}
              </div>

              {/* Account Active Card */}
              <div
                onClick={() => handleChange('isActive', !formData.isActive)}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between cursor-pointer hover:border-slate-300 transition-all"
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">Account Active</p>
                  <p className="text-xs font-semibold text-slate-400 mt-1">
                    Archived students stay in history and can be reactivated later.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={() => {}}
                  className="w-5 h-5 accent-blue-600 rounded cursor-pointer shrink-0 ml-4"
                />
              </div>
            </div>

            {/* ROLES section matching Screenshot 2 */}
            <div className="space-y-3 pt-2">
              <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">ROLES</p>
              <div className="flex flex-wrap gap-3">
                {['ADMIN', 'MANAGER', 'COACH', 'STUDENT'].map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleChange('role', r)}
                    className={`px-6 py-2.5 rounded-full text-xs font-extrabold tracking-wider transition-all cursor-pointer ${
                      formData.role === r
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/20'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Email Sign-in Link Checkbox matching Screenshot 2 */}
            <div className="flex items-center gap-3 pt-2">
              <input
                type="checkbox"
                id="emailLinkPage"
                checked={formData.useEmailLink}
                onChange={e => handleChange('useEmailLink', e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
              />
              <label htmlFor="emailLinkPage" className="text-xs font-semibold text-slate-700 cursor-pointer">
                Email sign-in link (they set their own password)
              </label>
            </div>
          </div>

          {/* ── Password Fields Card matching Screenshot 3 ── */}
          {!formData.useEmailLink && (
            <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Login Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={e => handleChange('password', e.target.value)}
                  className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all ${
                    errors.password ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                  }`}
                />
                {errors.password && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.password}</p>}
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Confirm Login Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={e => handleChange('confirmPassword', e.target.value)}
                  className={`w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold outline-none transition-all ${
                    errors.confirmPassword ? 'border-rose-500 ring-2 ring-rose-500/10' : 'border-slate-200 focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300'
                  }`}
                />
                {errors.confirmPassword && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{errors.confirmPassword}</p>}
              </div>
            </div>
          )}

          {/* ── ADDRESS Section Card matching Screenshots 3 & 4 ── */}
          <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
            <p className="text-sm font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-3">
              ADDRESS
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Address Line 1</label>
                <input
                  type="text"
                  placeholder="e.g. 42, MG Road"
                  value={formData.addressLine1}
                  onChange={e => handleChange('addressLine1', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Address Line 2</label>
                <input
                  type="text"
                  placeholder="Flat / Floor / Building (optional)"
                  value={formData.addressLine2}
                  onChange={e => handleChange('addressLine2', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Country</label>
                <input
                  type="text"
                  value={formData.country}
                  onChange={e => handleChange('country', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Province / Region</label>
                <div className="relative">
                  <select
                    value={formData.province}
                    onChange={e => handleChange('province', e.target.value)}
                    className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800 appearance-none cursor-pointer"
                  >
                    <option value="">Select Province / Region</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Tamil Nadu">Tamil Nadu</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <ChevronDown size={16} />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">City / Municipality</label>
                <div className="relative">
                  <select
                    value={formData.city}
                    onChange={e => handleChange('city', e.target.value)}
                    className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all text-slate-800 appearance-none cursor-pointer"
                  >
                    <option value="">Select Province / Region first</option>
                    <option value="Mumbai">Mumbai</option>
                    <option value="Bengaluru">Bengaluru</option>
                    <option value="Pune">Pune</option>
                    <option value="Delhi">Delhi</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <ChevronDown size={16} />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Postcode</label>
                <input
                  type="text"
                  placeholder="e.g. 560001"
                  value={formData.postcode}
                  onChange={e => handleChange('postcode', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Latitude (optional)</label>
                <input
                  type="text"
                  placeholder=""
                  value={formData.latitude}
                  onChange={e => handleChange('latitude', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">Longitude (optional)</label>
                <input
                  type="text"
                  placeholder=""
                  value={formData.longitude}
                  onChange={e => handleChange('longitude', e.target.value)}
                  className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all"
                />
              </div>
            </div>

            <p className="text-xs font-semibold text-slate-500 pt-2">
              If you enter any address field, please fill at least <span className="font-extrabold text-slate-700">Country</span> and <span className="font-extrabold text-slate-700">City</span>. Postcode, Province, and Lat/Lng are optional.
            </p>
          </div>

          {/* Action Button matching Screenshot 4 */}
          <div className="flex justify-end pt-2">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isSubmitting}
              className="px-8 py-3.5 bg-purple-600 text-white rounded-2xl font-extrabold text-xs shadow-lg shadow-purple-500/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSubmitting ? 'Creating...' : 'Create Student'}
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddStudentPage;
