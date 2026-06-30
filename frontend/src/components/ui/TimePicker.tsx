import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ChevronDown, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface TimePickerProps {
  value: string; // HH:mm format
  onChange: (timeStr: string) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  className?: string;
}

const TIME_SLOTS = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00'
];

export const CustomTimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  placeholder = 'Select Time',
  label,
  required,
  error,
  disabled,
  className
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const format12Hour = (time24: string) => {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr || '00';
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  };

  return (
    <div className={cn("space-y-1.5 relative", className)} ref={containerRef}>
      {label && (
        <label className="block text-xs font-extrabold text-slate-700">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Trigger Box */}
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
          <Clock size={18} className="text-purple-600 shrink-0" />
          <span className={cn("truncate", !value ? "text-slate-400 font-normal" : "text-slate-800 font-semibold font-mono")}>
            {value ? format12Hour(value) : placeholder}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {value && !disabled && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(''); }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={16} className="text-slate-400" />
        </div>
      </div>

      {error && <p className="text-[11px] font-extrabold text-rose-500 ml-1">{error}</p>}

      {/* Popover Time Slots Grid */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-full mt-2 z-50 bg-white border border-slate-100 rounded-3xl p-4 shadow-2xl w-64 max-h-60 overflow-y-auto custom-scrollbar"
          >
            <div className="grid grid-cols-2 gap-2">
              {TIME_SLOTS.map(slot => {
                const active = value === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => { onChange(slot); setIsOpen(false); }}
                    className={cn(
                      "py-2 px-3 rounded-xl text-xs font-mono font-bold transition-all text-center cursor-pointer",
                      active
                        ? "bg-purple-600 text-white shadow-md shadow-purple-500/30 scale-105"
                        : "bg-slate-50 text-slate-700 hover:bg-purple-50 hover:text-purple-600"
                    )}
                  >
                    {format12Hour(slot)}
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
