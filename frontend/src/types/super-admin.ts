export interface SuperAdminStats {
  totalAcademies: number;
  activeAcademies: number;
  totalStudents: number;
  mrr: number;
  conversionRate: number;
  totalTrials: number;
  academyGrowth: { month: string; count: number }[];
}

export interface SystemLog {
  id: string;
  log_type: string;
  message: string;
  created_at: string;
  academy_id?: string;
  metadata?: any;
}

export interface SuperAdminDashboardResponse {
  stats: SuperAdminStats;
}
