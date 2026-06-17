import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Info, Check, X } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface StaffMember {
  id: string;
  full_name: string | null;
  username: string;
  role: string;
}

interface DetailedAddress {
  code?: string;
  manager_id?: string;
  address_line1?: string;
  address_line2?: string;
  country?: string;
  province?: string;
  city?: string;
  postcode?: string;
  latitude?: string;
  longitude?: string;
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

const NewBranchPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Form states
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [phonePrefix, setPhonePrefix] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [mode, setMode] = useState<'offline' | 'online' | 'hybrid'>('offline');
  const [managerId, setManagerId] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Address states
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [country, setCountry] = useState('India');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  // Success dialog state
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch staff and branch (if editing)
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        // Load staff members for Manager dropdown
        const staffData = await fetchWithAuth('/staff');
        setStaff(staffData || []);

        if (id) {
          // Fetch all branches (including inactive ones) to find the branch details
          const branchesList = await fetchWithAuth('/branches?include_inactive=true');
          const found = branchesList?.find((b: any) => b.id === id);
          if (found) {
            setName(found.name || '');
            setMode(found.mode || 'offline');
            setIsActive(found.is_active !== false);

            // Parse phone prefix and phone number
            if (found.contact_number) {
              const match = found.contact_number.match(/^(\+\d+)\s+(.*)$/);
              if (match) {
                setPhonePrefix(match[1]);
                setPhoneNumber(match[2]);
              } else {
                setPhoneNumber(found.contact_number);
              }
            }

            // Parse JSON address details
            if (found.address) {
              try {
                const addr = JSON.parse(found.address) as DetailedAddress;
                setCode(addr.code || '');
                setManagerId(addr.manager_id || '');
                setAddressLine1(addr.address_line1 || '');
                setAddressLine2(addr.address_line2 || '');
                setCountry(addr.country || 'India');
                setProvince(addr.province || '');
                setCity(addr.city || '');
                setPostcode(addr.postcode || '');
                setLatitude(addr.latitude || '');
                setLongitude(addr.longitude || '');
              } catch {
                // If address is not valid JSON, treat it as addressLine1 for backwards compatibility
                setAddressLine1(found.address);
              }
            }
          } else {
            toast('Branch not found.', 'error');
            navigate('/branches');
          }
        }
      } catch (err: any) {
        toast(err.message || 'Failed to load details.', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id, navigate, toast]);

  // Handle Escape key to close success modal
  useEffect(() => {
    if (!showSuccessModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSuccessModal(false);
        navigate('/branches');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSuccessModal, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast('Branch Name is required.', 'error');
      return;
    }
    if (!code.trim()) {
      toast('Branch Code is required.', 'error');
      return;
    }

    // Basic address check: "If you enter any address field, please fill at least Country and City."
    const hasAnyAddressField = addressLine1 || addressLine2 || province || city || postcode || latitude || longitude;
    if (hasAnyAddressField) {
      if (!country.trim() || !city.trim()) {
        toast('If entering address details, Country and City are required.', 'error');
        return;
      }
    }

    setSaving(true);

    // Prepare JSON address payload
    const addressPayload: DetailedAddress = {
      code: code.trim(),
      manager_id: managerId || undefined,
      address_line1: addressLine1.trim() || undefined,
      address_line2: addressLine2.trim() || undefined,
      country: country.trim() || undefined,
      province: province.trim() || undefined,
      city: city.trim() || undefined,
      postcode: postcode.trim() || undefined,
      latitude: latitude.trim() || undefined,
      longitude: longitude.trim() || undefined
    };

    const contactNumber = phoneNumber.trim() ? `${phonePrefix} ${phoneNumber.trim()}` : null;

    const payload = {
      name: name.trim(),
      address: JSON.stringify(addressPayload),
      contact_number: contactNumber,
      mode,
      is_active: isActive
    };

    try {
      if (id) {
        await fetchWithAuth(`/branches/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        setSuccessMessage('Branch updated successfully');
      } else {
        await fetchWithAuth('/branches', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSuccessMessage('Branch created successfully');
      }
      setShowSuccessModal(true);
    } catch (err: any) {
      toast(err.message || 'Failed to save branch details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Province change: reset city if new state selected and preset exists
  const handleProvinceChange = (val: string) => {
    setProvince(val);
    setCity('');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-slate-500 text-sm font-semibold animate-pulse">Loading branch details...</p>
        </div>
      </div>
    );
  }

  // Determine if province has preset cities
  const citiesPresetList = province && CITIES_BY_STATE[province] ? CITIES_BY_STATE[province] : [];

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <div>
        <button 
          onClick={() => navigate('/branches')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all"
        >
          <ChevronLeft size={16} />
          Back
        </button>
      </div>

      {/* Header Panel */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 relative overflow-hidden border-t-4 border-t-primary">
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-primary tracking-tight">
            {id ? 'Edit Branch' : 'Add Branch'}
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1.5">
            Create or update branch details with cleaner sections, better spacing, and a more premium UI.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Info Card */}
        <div className="bg-white rounded-3xl border border-slate-100 shadow-lg shadow-slate-100/40 p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                Branch Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Main Branch"
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                Branch Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Unique code"
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Phone Prefix & Phone Input */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
              Phone Number
            </label>
            <div className="flex gap-2">
              <select
                value={phonePrefix}
                onChange={(e) => setPhonePrefix(e.target.value)}
                className="px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all"
              >
                <option value="+91">+91 (IN)</option>
                <option value="+1">+1 (US/CA)</option>
                <option value="+44">+44 (UK)</option>
                <option value="+971">+971 (UAE)</option>
                <option value="+61">+61 (AU)</option>
                <option value="+65">+65 (SG)</option>
              </select>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Mode Selector */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-2">
              Branch Mode <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { value: 'offline', label: 'Offline', desc: 'In-person sessions at a physical location' },
                { value: 'online', label: 'Online', desc: 'Remote / virtual sessions only' },
                { value: 'hybrid', label: 'Online + Offline', desc: 'Offers both in-person and online sessions' }
              ].map((opt) => {
                const isSel = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value as any)}
                    className={`flex items-start gap-4 p-5 border rounded-3xl text-left transition-all ${
                      isSel 
                        ? 'border-primary bg-primary/5 shadow-sm shadow-primary/5' 
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="pt-0.5">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                        isSel ? 'border-primary bg-primary' : 'border-slate-300 bg-white'
                      }`}>
                        {isSel && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${isSel ? 'text-primary' : 'text-slate-800'}`}>{opt.label}</p>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Manager Dropdown */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
              Manager (optional)
            </label>
            <div className="relative">
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all appearance-none"
              >
                <option value="">— None —</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name || s.username} ({s.role})
                  </option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                ▼
              </div>
            </div>
          </div>

          {/* Branch Active Checkbox */}
          <div className="flex items-start gap-4 p-5 bg-slate-50 border border-slate-100 rounded-3xl select-none cursor-pointer" onClick={() => setIsActive(!isActive)}>
            <div className="pt-0.5">
              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                isActive ? 'border-primary bg-primary text-white' : 'border-slate-300 bg-white'
              }`}>
                {isActive && <Check size={12} strokeWidth={3} />}
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Branch Active</p>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">Disable this branch to archive it while preserving all related records.</p>
            </div>
          </div>

          {/* BRANCH ADDRESS Section */}
          <div className="pt-6 border-t border-slate-100 space-y-6">
            <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
              BRANCH ADDRESS
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Address Line 1
                </label>
                <input
                  type="text"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="e.g. 42, MG Road"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Address Line 2
                </label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Flat / Floor / Building (optional)"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>

              {/* Province dropdown if Country is India, otherwise standard input */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Province / Region
                </label>
                {country.toLowerCase() === 'india' ? (
                  <div className="relative">
                    <select
                      value={province}
                      onChange={(e) => handleProvinceChange(e.target.value)}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all appearance-none"
                    >
                      <option value="">Select Province / Region</option>
                      {INDIAN_STATES.map((state) => (
                        <option key={state} value={state}>{state}</option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                      ▼
                    </div>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder="Province / Region"
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                  />
                )}
              </div>

              {/* City dropdown if Country is India and we have presets, otherwise text input */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  City / Municipality
                </label>
                {country.toLowerCase() === 'india' && citiesPresetList.length > 0 ? (
                  <div className="relative">
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all appearance-none"
                    >
                      <option value="">Select City</option>
                      {citiesPresetList.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                      <option value="other_manual">Other / Enter manually...</option>
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                      ▼
                    </div>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={city === 'other_manual' ? '' : city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={province ? "Enter city name" : "Select Province / Region first"}
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                  />
                )}
              </div>

              {/* If "Other / Enter manually" selected for city, show text input field */}
              {city === 'other_manual' && (
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                    Enter City Name Manually
                  </label>
                  <input
                    type="text"
                    required
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Enter city"
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Postcode
                </label>
                <input
                  type="text"
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  placeholder="e.g. 560001"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Latitude <span className="text-[9px] text-slate-400 font-bold tracking-tight">(optional)</span>
                </label>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 12.9716"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">
                  Longitude <span className="text-[9px] text-slate-400 font-bold tracking-tight">(optional)</span>
                </label>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 77.5946"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-sm outline-none focus:bg-white focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <p className="text-xs text-slate-400 font-semibold mt-3 flex items-center gap-1.5">
              <Info size={14} className="text-slate-400" />
              If you enter any address field, please fill at least Country and City. Postcode, Province, and Lat/Lng are optional.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/branches')}
            disabled={saving}
            className="px-6 py-3.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-700 shadow-sm transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-8 py-3.5 bg-primary hover:bg-primary/95 text-white rounded-2xl font-bold text-sm shadow-md shadow-primary/20 transition-all flex items-center gap-2"
          >
            {saving ? 'Saving...' : id ? 'Save Changes' : 'Create'}
          </button>
        </div>
      </form>

      {/* Success Dialog Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl p-8 border border-slate-100 flex flex-col items-start relative animate-in zoom-in-95 duration-200 border-t-8 border-t-emerald-500 overflow-hidden">
            {/* Close button X */}
            <button 
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                navigate('/branches');
              }}
              className="absolute right-6 top-6 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X size={18} />
            </button>

            {/* Success Badge & Icon */}
            <div className="flex items-center">
              <div className="w-12 h-12 rounded-full bg-[#def7ec] text-[#03543f] flex items-center justify-center shrink-0">
                <Check size={22} strokeWidth={3} />
              </div>
              <span className="text-[#03543f] bg-[#def7ec] border border-[#bcf0da] px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ml-3">
                SUCCESS
              </span>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mt-4">
              Success
            </h3>

            <div className="w-full bg-[#f3faf7] border border-[#def7ec] rounded-2xl p-5 text-sm font-semibold text-slate-700 mt-4 leading-relaxed text-left">
              {successMessage}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                navigate('/branches');
              }}
              className="mt-6 px-7 py-3 bg-primary hover:bg-primary/95 text-white rounded-full font-bold text-sm shadow-md transition-all self-end"
            >
              Got it
            </button>

            <span className="text-xs text-slate-400 font-semibold mt-4 text-center block w-full">
              Press Esc to close
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewBranchPage;
