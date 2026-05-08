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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [academy, setAcademy] = useState<AcademyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [subdomain] = useState<string | null>(() => {
    const hostname = window.location.hostname;
    const parts = hostname.split('.');
    
    let sub = null;
    if (hostname.includes('localhost') || hostname.includes('lvh.me')) {
      if (parts.length >= 2) sub = parts[0];
    } else if (parts.length >= 3) {
      const first = parts[0];
      if (first !== 'www') sub = first;
    }
    return sub;
  });
  
  const lastFetchedAcademyId = useRef<string | null>(null);

  const fetchAcademyDetails = useCallback(async (academyIdOrSlug: string, isSlug = false, force = false) => {
    if (!force && !isSlug && lastFetchedAcademyId.current === academyIdOrSlug) return;
    
    try {
      if (!isSlug) lastFetchedAcademyId.current = academyIdOrSlug;

      let query = supabase.from('academies').select('*');
      if (isSlug) {
        query = query.eq('slug', academyIdOrSlug);
      } else {
        query = query.eq('id', academyIdOrSlug);
      }

      const { data, error } = await query.single();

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
      
      // If we are on a subdomain but not logged in, fetch branding
      if (!currentUser && subdomain) {
        await fetchAcademyDetails(subdomain, true);
        setLoading(false);
        return;
      }

      if (currentUser) {
        setUser(currentUser);
        setRole(currentUser?.user_metadata?.role ?? 'Owner');
        setPermissions(currentUser?.user_metadata?.permissions ?? []);
        const academyId = currentUser?.user_metadata?.academy_id;
        
        if (academyId) {
          await fetchAcademyDetails(academyId);
          
          // Cross-Tenant Check: If on a subdomain, ensure it matches user's academy
          if (subdomain) {
            const { data: subAcademy } = await supabase
              .from('academies')
              .select('id')
              .eq('slug', subdomain)
              .single();
            
            if (subAcademy && subAcademy.id !== academyId && currentUser?.user_metadata?.role !== 'super_admin') {
              console.warn('[Security] Tenant mismatch detected');
              // We don't sign out here, but the backend will block requests.
              // UI should show an error state.
            }
          }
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
              setPermissions(decoded.permissions || []);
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
        lastFetchedAcademyId.current = null;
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
    lastFetchedAcademyId.current = null;
  };

  return (
    <AuthContext.Provider value={{ user, role, permissions, academy, loading, signOut, refreshAcademy, subdomain }}>
      {children}
    </AuthContext.Provider>
  );
};

