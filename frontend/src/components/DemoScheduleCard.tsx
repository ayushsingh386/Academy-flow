import React, { useState } from 'react';
import { Calendar, Video, User, ChevronDown, Check } from 'lucide-react';
import { cn } from '../lib/utils';

interface DemoScheduleCardProps {
  onSchedule?: (data: DemoFormData) => void;
  isLoading?: boolean;
}

interface DemoFormData {
  date: string;
  time: string;
  coachId: string;
  demoLink: string;
}

const DemoScheduleCard: React.FC<DemoScheduleCardProps> = ({ onSchedule, isLoading }) => {
  const [formData, setFormData] = useState<DemoFormData>({
    date: '',
    time: '',
    coachId: '',
    demoLink: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSchedule) onSchedule(formData);
  };

  const coaches = [
    { id: '1', name: 'Magnus Coach' },
    { id: '2', name: 'Hikaru Trainer' },
    { id: '3', name: 'Judit Polgar' }
  ];

  return (
    <div className="w-full max-w-lg mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-700">
      <div className="p-8 border-b border-gray-50 flex items-center bg-gray-50/50">
        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white mr-4 shadow-lg shadow-blue-500/20">
          <Calendar size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight leading-tight">Schedule Demo Class</h2>
          <p className="text-sm text-gray-500 font-medium">Set up a session for your potential student.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-8 space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 ml-1 flex items-center">
              Date <span className="text-red-500 ml-1">*</span>
            </label>
            <div className="relative group">
              <input
                type="date"
                required
                className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
              <Calendar className="absolute left-3.5 top-3.5 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 ml-1">
              Time <span className="text-red-500 ml-1">*</span>
            </label>
            <div className="relative group">
              <input
                type="time"
                required
                className="w-full pl-4 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-gray-700 ml-1">
            Assign Coach <span className="text-red-500 ml-1">*</span>
          </label>
          <div className="relative group">
            <select
              required
              className="w-full pl-10 pr-10 py-3 bg-white border border-gray-200 rounded-xl text-sm appearance-none focus:ring-4 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
              value={formData.coachId}
              onChange={(e) => setFormData({ ...formData, coachId: e.target.value })}
            >
              <option value="">Select a coach</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {coach.name}
                </option>
              ))}
            </select>
            <User className="absolute left-3.5 top-3.5 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
            <ChevronDown className="absolute right-3.5 top-3.5 text-gray-400 pointer-events-none" size={16} />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-gray-700 ml-1">
            Demo Link (Google Meet / Zoom)
          </label>
          <div className="relative group">
            <input
              type="url"
              placeholder="https://meet.google.com/..."
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-4 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
              value={formData.demoLink}
              onChange={(e) => setFormData({ ...formData, demoLink: e.target.value })}
            />
            <Video className="absolute left-3.5 top-3.5 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
          </div>
        </div>

        <div className="pt-4 flex items-center justify-between gap-4">
          <button
            type="button"
            className="px-6 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50 rounded-xl transition-colors border border-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className={cn(
              "flex-1 flex items-center justify-center px-6 py-3 bg-slate-900 text-white rounded-xl text-sm font-bold shadow-xl shadow-slate-200 hover:bg-slate-800 active:scale-95 transition-all outline-none",
              isLoading && "opacity-80 pointer-events-none"
            )}
          >
            {isLoading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            ) : (
              <>
                <Check className="mr-2" size={18} />
                Schedule Demo
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DemoScheduleCard;
