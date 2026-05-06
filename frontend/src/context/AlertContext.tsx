import { createContext, useContext } from 'react';
export interface Alert {
  id: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  content: string;
  linked_id: string;
  is_resolved: boolean;
  created_at: string;
}

interface AlertContextType {
  alerts: Alert[];
  loading: boolean;
  refreshAlerts: () => void;
  resolveAlert: (id: string) => Promise<void>;
}

export const AlertContext = createContext<AlertContextType | undefined>(undefined);

// Provider component moved to AlertProvider.tsx

export const useAlerts = () => {
  const context = useContext(AlertContext);
  if (context === undefined) {
    throw new Error('useAlerts must be used within an AlertProvider');
  }
  return context;
};
