import React, { useState, useEffect, useCallback } from 'react';
import { fetchWithAuth } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { AlertContext, type Alert } from './AlertContext';

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, academy } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAlerts = useCallback(async () => {
    // Prevention: Do not hit backend if not fully authenticated or academy not yet ready
    if (!user || !academy) {
      return;
    }
    
    try {
      setLoading(true);
      const data = await fetchWithAuth('/alerts');
      setAlerts(data || []);
    } catch (err) {
      console.error('Failed to fetch alerts:', err);
    } finally {
      setLoading(false);
    }
  }, [user, academy]);

  useEffect(() => {
    if (user && academy) {
      fetchAlerts();
    } else {
      setAlerts([]); 
    }
  }, [user, academy, fetchAlerts]);

  const resolveAlert = async (id: string) => {
    try {
      await fetchWithAuth(`/alerts/${id}/resolve`, { method: 'PATCH' });
      setAlerts(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <AlertContext.Provider value={{ alerts, loading, refreshAlerts: fetchAlerts, resolveAlert }}>
      {children}
    </AlertContext.Provider>
  );
};
