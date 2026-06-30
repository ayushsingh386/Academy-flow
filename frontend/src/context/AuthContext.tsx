import { createContext } from 'react';
import type { User } from '@supabase/supabase-js';

export type Role = 'Owner' | 'Admin' | 'Sales Person' | 'Coach' | 'Manager' | 'Student' | 'Parent' | 'super_admin';


export interface AcademyInfo {
  id: string;
  name: string;
  academy_name?: string;
  logo_url?: string;
  logoUrl?: string; // Compability with Layout.tsx
  contact_number?: string;
  address?: string;
  email?: string;
  status?: 'pending' | 'approved' | 'rejected' | 'suspended';
  subscription_status?: 'none' | 'trial' | 'active' | 'expired';
  trial_expires_at?: string;
  academy_address?: string;
  academy_website?: string;
  description?: string;
  primary_color?: string;
  secondary_color?: string;
  timezone?: string;
  date_format?: string;
  notification_prefs?: { email: boolean; whatsapp: boolean; sms: boolean };
  subscription_plan?: string;
  slug?: string;
  attendance_risk_threshold_percent?: number;
}

interface AuthContextType {
  user: User | null;
  role: Role | null;
  permissions: string[];
  academy: AcademyInfo | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshAcademy: () => Promise<void>;
  subdomain: string | null;
}

export const DEFAULT_ACADEMY: AcademyInfo = {
  id: '00000000-0000-0000-0000-000000000000',
  name: 'AcademyFlow Portal'
};

export const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  permissions: [],
  academy: null,
  loading: true,
  signOut: async () => {},
  refreshAcademy: async () => {},
  subdomain: null,
});

// AuthProvider moved to AuthProvider.tsx
// useAuth moved to hooks/useAuth.ts
