import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or DD/MM/YYYY
  onChange: (dateStr: string) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  className?: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS_OF_WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const CustomDatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select Date',
  label,
  required,
  error,
  disabled,
  className
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse initial date or fallback to today
  const parseInitialDate = () => {
    if (!value) return new Date();
    if (value.includes('/')) {
      const parts = value.split('/');
      if (parts.length === 3) return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    }
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  };

  const [currentViewDate, setCurrentViewDate] = useState<Date>(parseInitialDate());

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const viewYear = currentViewDate.getFullYear();
  const viewMonth = currentViewDate.getMonth();

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentViewDate(new Date(viewYear, viewMonth - 1, 1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentViewDate(new Date(viewYear, viewMonth + 1, 1));
  };

  const handleSelectDay = (day: number) => {
    const selected = new Date(viewYear, viewMonth, day);
    const yyyy = selected.getFullYear();
    const mm = String(selected.getMonth() + 1).padStart(2, '0');
    const dd = String(selected.getDate()).padStart(2, '0');
    const formatted = `${yyyy}-${mm}-${dd}`;
    onChange(formatted);
    setIsOpen(false);
  };

  const handlePreset = (type: 'today' | 'tomorrow' | 'next_week' | 'end_month') => {
    const d = new Date();
    if (type === 'tomorrow') d.setDate(d.getDate() + 1);
    else if (type === 'next_week') d.setDate(d.getDate() + 7);
    else if (type === 'end_month') {
      d.setMonth(d.getMonth() + 1);
      d.setDate(0);
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    onChange(`${yyyy}-${mm}-${dd}`);
    setCurrentViewDate(d);
    setIsOpen(false);
  };

  // Generate calendar grid days
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const isSelectedDay = (day: number) => {
    if (!value) return false;
    const dateObj = parseInitialDate();
    return (
      dateObj.getFullYear() === viewYear &&
      dateObj.getMonth() === viewMonth &&
      dateObj.getDate() === day
    );
  };

  const formatDisplayValue = () => {
    if (!value) return '';
    const dateObj = parseInitialDate();
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const yyyy = dateObj.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  return (
    <div className={cn("space-y-1.5 relative", className)} ref={containerRef}>
      {label && (
        <label className="block text-xs font-extrabold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Input Trigger Box */}
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          "w-full px-5 py-3.5 bg-white border rounded-2xl text-sm font-semibold flex items-center justify-between transition-all cursor-pointer select-none shadow-xs",
          isOpen ? "border-purple-500 ring-4 ring-purple-500/10" : "border-slate-200 hover:border-slate-300",
          error && "border-rose-500 ring-2 ring-rose-500/10",
          disabled && "opacity-50 cursor-not-allowed bg-slate-50"
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Calendar size={18} className="text-purple-600 shrink-0" />
          <span className={cn("truncate", !value ? "text-slate-400 font-normal" : "text-slate-800 font-semibold font-mono")}>
            {value ? formatDisplayValue() : placeholder}
          </span>
        </div>
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(''); }}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {error && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{error}</p>}

      {/* Modern Popover Calendar Grid */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full mt-2 z-50 bg-white border border-slate-100 rounded-3xl p-6 shadow-2xl w-80 space-y-4"
          >
            {/* Presets Row */}
            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
              <button type="button" onClick={() => handlePreset('today')} className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-[11px] font-extrabold transition-colors">Today</button>
              <button type="button" onClick={() => handlePreset('tomorrow')} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-extrabold transition-colors">Tomorrow</button>
              <button type="button" onClick={() => handlePreset('next_week')} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-extrabold transition-colors">+1 Wk</button>
              <button type="button" onClick={() => handlePreset('end_month')} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-extrabold transition-colors">End Month</button>
            </div>

            {/* Header Navigation */}
            <div className="flex justify-between items-center px-1">
              <span className="text-sm font-extrabold text-slate-900">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <div className="flex gap-1">
                <button type="button" onClick={handlePrevMonth} className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-600 transition-colors"><ChevronLeft size={16} /></button>
                <button type="button" onClick={handleNextMonth} className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-600 transition-colors"><ChevronRight size={16} /></button>
              </div>
            </div>

            {/* Days of week */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {DAYS_OF_WEEK.map((d, idx) => (
                <span key={idx} className="text-[11px] font-extrabold text-slate-400 py-1">{d}</span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {[...Array(firstDayIndex)].map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {[...Array(daysInMonth)].map((_, i) => {
                const day = i + 1;
                const active = isSelectedDay(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={cn(
                      "h-9 w-9 mx-auto rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer",
                      active
                        ? "bg-purple-600 text-white font-black shadow-md shadow-purple-500/30 scale-105"
                        : "text-slate-700 hover:bg-purple-50 hover:text-purple-600"
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
