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
