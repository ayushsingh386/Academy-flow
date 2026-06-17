import React, { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { AuthContext, type Role, type AcademyInfo, DEFAULT_ACADEMY } from './AuthContext';
import { jwtDecode } from 'jwt-decode';

interface StaffJWTPayload {
  id: string;
  username: string;
  role: string;
  academyId: string;
  permissions: string[];
  exp: number;
}

const ROLE_DEFAULTS: Record<string, string[]> = {
  'Owner': ['*'],
  'Admin': [
    'Dashboard', 'Dashboard: AI', 'Dashboard: Stats', 'Dashboard: Revenue', 'Dashboard: Analytics', 'Dashboard: Tasks', 'Dashboard: Operations',
    'Leads', 'Demo Management', 'Students', 'Batches', 'Attendance', 'Sessions',
    'Homework', 'Syllabus', 'Extra Sessions', 'Coach Intelligence', 'Coaches', 
    'Messages', 'Automation', 'Fees & Payments', 'Reports', 'Staff Members', 'Enrollments', 'Managers'
  ],
  'Sales Person': ['Leads', 'Demo Management', 'Messages', 'Automation', 'Dashboard', 'Enrollments', 'Managers'],
  'Coach': [
    'Students', 'Batches', 'Attendance', 'Sessions', 'Homework', 'Syllabus', 
    'Extra Sessions', 'Coach Intelligence', 'Availability', 'Enrollments'
  ],
  'Parent': ['Homework', 'Attendance', 'Syllabus']
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [academy, setAcademy] = useState<AcademyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [subdomain] = useState<string | null>(null); // Subdomain detection disabled as per user request
  
  const fetchPromiseRef = useRef<{ id: string, promise: Promise<void> } | null>(null);

  const fetchAcademyDetails = useCallback(async (academyIdOrSlug: string, isSlug = false, force = false) => {
    if (!force && !isSlug && fetchPromiseRef.current?.id === academyIdOrSlug) {
      return fetchPromiseRef.current.promise;
    }

    const promise = (async () => {
      try {
        let query = supabase.from('academies').select('*');
        if (isSlug) {
          query = query.eq('slug', academyIdOrSlug);
        } else {
          query = query.eq('id', academyIdOrSlug);
        }

        const { data, error } = await query.maybeSingle();

        if (!error && data) {
          setAcademy({ 
            ...data,
            name: data.academy_name || 'AcademyFlow Portal',
            logoUrl: data.logo_url // for compatibility
          });
        } else {
          if (!isSlug) setAcademy(DEFAULT_ACADEMY);
        }
      } catch {
        if (!isSlug) setAcademy(DEFAULT_ACADEMY);
      }
    })();

    if (!isSlug) {
      fetchPromiseRef.current = { id: academyIdOrSlug, promise };
    }

    return promise;
  }, []);

  const refreshAcademy = async () => {
     let academyId = user?.user_metadata?.academy_id;
     if (!academyId && localStorage.getItem('staff_token')) {
        const staffToken = localStorage.getItem('staff_token');
        if (staffToken) {
          const decoded = jwtDecode<StaffJWTPayload>(staffToken);
          academyId = decoded.academyId;
        }
     }
     if (academyId) await fetchAcademyDetails(academyId, false, true);
  };

  // ── Theme Application Effect ──
  useEffect(() => {
    if (!academy) return;

    const root = document.documentElement;
    
    // Helper to convert hex to HSL for Tailwind HSL variables
    const hexToHsl = (hex: string) => {
      let r = 0, g = 0, b = 0;
      if (hex.length === 4) {
        r = parseInt(hex[1] + hex[1], 16);
        g = parseInt(hex[2] + hex[2], 16);
        b = parseInt(hex[3] + hex[3], 16);
      } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
      }
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const l = (max + min) / 2;
      let h = 0, s = 0;
      if (max === min) {
        h = s = 0;
      } else {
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

    if (academy?.primary_color) {
      const hsl = hexToHsl(academy.primary_color);
      const l = parseInt(hsl.split(' ')[2]);
      root.style.setProperty('--primary', hsl);
      root.style.setProperty('--ring', hsl);
      // Auto-calculate foreground for contrast
      const fg = l > 70 ? '222.2 47.4% 11.2%' : '210 40% 98%';
      root.style.setProperty('--primary-foreground', fg);
    }
    if (academy?.secondary_color) {
      const hsl = hexToHsl(academy.secondary_color);
      root.style.setProperty('--secondary', hsl);
    }
  }, [academy]);

  useEffect(() => {
    let isMounted = true;

    const handleSession = async (session: { user: User | null } | null) => {
      if (!isMounted) return;
      
      const currentUser = session?.user ?? null;
      
      // If we are on a subdomain but not logged in, fetch branding (DISABLED)
      /* if (!currentUser && subdomain) {
        await fetchAcademyDetails(subdomain, true);
        setLoading(false);
        return;
      } */

      if (currentUser) {
        setUser(currentUser);
        const userRole = (currentUser?.user_metadata?.role ?? 'Owner') as Role;
        setRole(userRole);
        
        // Use defaults if permissions are missing or empty
        const userPermissions = currentUser?.user_metadata?.permissions;
        setPermissions(userPermissions && userPermissions.length > 0 
          ? userPermissions 
          : (ROLE_DEFAULTS[userRole] || ['Dashboard'])
        );
        let academyId = currentUser?.user_metadata?.academy_id;
        
        if (!academyId && userRole === 'Owner') {
          // If local session is missing academy_id (e.g. after fresh provisioning), fetch the latest user from server
          const { data: { user: serverUser } } = await supabase.auth.getUser();
          if (serverUser?.user_metadata?.academy_id) {
            setUser(serverUser);
            academyId = serverUser.user_metadata.academy_id;
            // Force token refresh so the new claim is available for backend requests
            await supabase.auth.refreshSession();
          }
        }

        if (academyId) {
          console.log('[Auth] Fetching academy details for ID:', academyId);
          await fetchAcademyDetails(academyId);
        } else if (userRole === 'Owner') {
          console.log('[Auth] Owner missing academyId metadata, searching by owner_user_id...');
          const { data: ownedAcademy, error: searchError } = await supabase
            .from('academies')
            .select('id')
            .eq('owner_user_id', currentUser.id)
            .maybeSingle();
          
          if (ownedAcademy) {
            console.log('[Auth] Found owned academy via search:', ownedAcademy.id);
            await fetchAcademyDetails(ownedAcademy.id);
          } else {
            console.warn('[Auth] No owned academy found for user:', currentUser.id, searchError);
            setAcademy(null);
          }
        } else {
          // For Coaches/Sales, if academyId is missing, they might be orphaned
          setAcademy(null);
        }
        setLoading(false);
      } else {
        // Check for Staff Token
        const staffToken = localStorage.getItem('staff_token');
        if (staffToken) {
          try {
            const decoded = jwtDecode<StaffJWTPayload>(staffToken);
            if (decoded.exp * 1000 > Date.now()) {
              setUser({ id: decoded.id, email: decoded.username } as User);
              setRole(decoded.role as Role);
              
              // Use defaults if permissions are missing or empty
              setPermissions(decoded.permissions && decoded.permissions.length > 0 
                ? decoded.permissions 
                : (ROLE_DEFAULTS[decoded.role] || ['Dashboard'])
              );
              if (decoded.academyId) await fetchAcademyDetails(decoded.academyId);
              setLoading(false);
              return;
            } else {
              localStorage.removeItem('staff_token');
            }
          } catch {
            localStorage.removeItem('staff_token');
          }
        }
        
        setUser(null);
        setRole(null);
        setPermissions([]);
        setAcademy(null);
        fetchPromiseRef.current = null;
        setLoading(false);
      }
    };

    // Only run when subdomain is resolved (even if null)
    if (subdomain !== undefined) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        handleSession(session);
      });
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchAcademyDetails, subdomain]);

  const signOut = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('staff_token');
    setUser(null);
    setRole(null);
    setPermissions([]);
    setAcademy(null);
    fetchPromiseRef.current = null;
  };

  return (
    <AuthContext.Provider value={{ user, role, permissions, academy, loading, signOut, refreshAcademy, subdomain }}>
      {children}
    </AuthContext.Provider>
  );
};
