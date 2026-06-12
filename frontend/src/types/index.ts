export type LeadStage = 'New' | 'Contacted' | 'Demo Scheduled' | 'Demo Done' | 'Converted' | 'Lost';

export interface Lead {
  id: string;
  studentName: string;
  parentName: string;
  phone: string;
  email: string;
  stage: LeadStage;
  source: string;
  createdAt: string;
  lastContactedAt?: string;
  nextFollowUpAt?: string;
  followUpNote?: string;
  followUpStatus?: 'on_time' | 'missed';
  leadStatus?: 'active' | 'inactive' | 'cold';
  student_age?: number;
  student_level?: 'Beginner' | 'Adv Beginner' | 'Intermediate' | 'Semi-Advance' | 'Advance-A' | 'Advance-B' | 'Expert' | 'Master';
  notes: string[];

  tasks: Task[];
  reminders: Reminder[];
  interactions: Interaction[];
  ai_score?: number;
  ai_score_reason?: string;
  last_scored_at?: string;
  country?: string;
  timezone?: string;
}

export interface Reminder {
  id: string;
  message: string;
  dueDate: string;
  isDismissed: boolean;
}

export interface Interaction {
  id: string;
  type: 'Call' | 'Email' | 'Note' | 'Status Change' | 'WhatsApp';
  details: string;
  timestamp: string;
}

export interface Task {
  id: string;
  title: string;
  isCompleted: boolean;
  dueDate: string;
}

export interface Stage {
  id: LeadStage;
  title: string;
  color: string;
}

export const STAGES: { id: LeadStage; title: string; color: string }[] = [
  { id: 'New', title: 'New', color: 'bg-blue-50 text-blue-600 border border-blue-100' },
  { id: 'Contacted', title: 'Contacted', color: 'bg-amber-50 text-amber-600 border border-amber-100' },
  { id: 'Demo Scheduled', title: 'Demo Scheduled', color: 'bg-purple-50 text-purple-600 border border-purple-100' },
  { id: 'Demo Done', title: 'Demo Done', color: 'bg-indigo-50 text-indigo-600 border border-indigo-100' },
  { id: 'Converted', title: 'Converted', color: 'bg-emerald-50 text-emerald-600 border border-emerald-100' },
  { id: 'Lost', title: 'Lost', color: 'bg-rose-50 text-rose-600 border border-rose-100' },
];

export interface Student {
  id: string;
  name?: string;
  student_name: string;
  parent_name: string;
  phone: string;
  email: string;
  level: string;
  academy_id: string;
  fide_id?: string;
  scholarship_amount?: number;
  discount_type?: string;
  created_at: string;
  last_ai_report?: string;
  report_generated_at?: string;
  batch_id?: string;
}

export interface Payment {
  id: string;
  student_id: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  created_at: string;
}

export interface Attendance {
  id: string;
  student_id: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  date: string;
}

export interface Demo {
  id: string;
  lead_id: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  scheduled_at: string;
}

export interface MonthlyReport {
  id: string;
  student_id: string;
  report_month: string;
  attendance_percentage: number;
  rating_start: number;
  rating_end: number;
  rating_change: number;
  puzzles_completed: number;
  tournaments_played: number;
  ai_summary: string;
  strengths: string[];
  areas_for_improvement: string[];
  training_recommendations: string;
  coach_personal_note?: string;
  pdf_url?: string;
  status: 'draft' | 'published';
  created_at: string;
}

export interface CurriculumModule {
  id: string;
  title: string;
  category: 'opening' | 'tactics' | 'endgame' | 'strategy';
  level: number;
  description: string;
  recommended_rating_min?: number;
  recommended_rating_max?: number;
  is_active: boolean;
}

export interface StudentProgress {
  id: string;
  student_id: string;
  module_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  started_at?: string;
  completed_at?: string;
}
