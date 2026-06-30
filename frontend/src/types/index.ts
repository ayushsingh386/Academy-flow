export type LeadStage = 'New' | 'Demo Scheduling' | 'Follow Up Needed' | 'Talk Later' | 'Demo Done - Class Later' | 'Not Interested (Lost)' | 'Converted';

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
  { id: 'New', title: 'New', color: 'bg-slate-50 text-slate-700 border border-slate-200' },
  { id: 'Demo Scheduling', title: 'Demo Scheduling', color: 'bg-sky-50 text-sky-700 border border-sky-100' },
  { id: 'Follow Up Needed', title: 'Follow Up Needed', color: 'bg-yellow-50 text-yellow-800 border border-yellow-100' },
  { id: 'Talk Later', title: 'Talk Later', color: 'bg-orange-50 text-orange-700 border border-orange-100' },
  { id: 'Demo Done - Class Later', title: 'Demo Done - Class Later', color: 'bg-blue-50 text-blue-800 border border-blue-100' },
  { id: 'Converted', title: 'Converted', color: 'bg-emerald-50 text-emerald-700 border border-emerald-100' },
  { id: 'Not Interested (Lost)', title: 'Not Interested (Lost)', color: 'bg-rose-50 text-rose-700 border border-rose-100' },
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

export interface Batch {
  id: string;
  name: string;
  level?: string;
  coach_id?: string;
  academy_id: string;
  schedule_description?: string;
  meeting_link?: string;
  created_at?: string;
}

export interface Coach {
  id: string;
  name: string;
  email: string;
  phone?: string;
  username?: string;
  specialization?: string;
  experience_years?: number;
  availability_status?: 'Available' | 'Unavailable' | 'Leave';
  branch_id?: string | null;
  created_at?: string;
}

export interface Branch {
  id: string;
  name: string;
  address?: string;
  academy_id: string;
  created_at?: string;
}

export interface Level {
  id: string;
  name: string;
  description?: string;
  academy_id: string;
  created_at?: string;
}

export interface Enrollment {
  id: string;
  student_id?: string;
  student_name: string;
  mobile: string;
  email?: string;
  program: string;
  fee_amount: number;
  fee_due_date: string;
  fee_paid: boolean;
  fee_paid_at?: string;
  level?: string;
  branch_id?: string;
  coach_id?: string;
  enrolling_person?: string;
  billing_mode?: string;
  created_at?: string;
}

export interface Staff {
  id: string;
  username: string;
  full_name: string;
  role: 'Admin' | 'Coach' | 'Sales Person' | 'Manager' | 'Owner';
  is_active: boolean;
  email?: string;
  phone?: string;
  created_at: string;
  permissions?: string[];
}

