import React, { useState, useEffect } from 'react';
import { X, Loader2, Zap, User, Calendar, IndianRupee, AlertCircle, Send } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface Student {
  id: string;
  name: string;
  session_rate: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AutomatedBillingModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().split('T')[0].substring(0, 7)); // YYYY-MM
  
  const [previewData, setPreviewData] = useState<{ sessions: number; amount: number } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchStudents();
      setPreviewData(null);
      setError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedStudent && selectedMonth) {
      fetchPreview();
    }
  }, [selectedStudent, selectedMonth]);

  const fetchStudents = async () => {
    try {
      const data = await fetchWithAuth('/students');
      setStudents(data || []);
    } catch (err) {
      console.error('Failed to load students', err);
    }
  };

  const fetchPreview = async () => {
    setLoadingPreview(true);
    setError(null);
    try {
      // We'll reuse the attendance/all endpoint but we might need a specific preview endpoint
      // Or just wait for the user to click "Calculate"
      const res = await fetchWithAuth(`/attendance/all?student_id=${selectedStudent}&month=${selectedMonth}`);
      const sessions = (res || []).filter((r: any) => r.status === 'PRESENT').length;
      
      const student = students.find(s => s.id === selectedStudent);
      const rate = student?.session_rate || 0;
      
      setPreviewData({ sessions, amount: sessions * rate });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedStudent || !selectedMonth) return;
    
    setLoading(true);
    setError(null);
    try {
      await fetchWithAuth('/payments/auto-generate', {
        method: 'POST',
        body: JSON.stringify({ student_id: selectedStudent, month: selectedMonth })
      });
      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex justify-center items-center p-4 animate-in fade-in duration-300" onClick={onClose}>
      <div className="w-full max-w-md bg-white border border-gray-100 rounded-[32px] shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300 overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-white shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shadow-sm border border-amber-100">
              <Zap size={24} fill="currentColor" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">Automated Billing</h2>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">Session-Based Invoicing</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all outline-none">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-6 overflow-y-auto flex-1 custom-scrollbar" data-lenis-prevent>
          {error && (
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 text-sm font-bold flex items-center animate-in slide-in-from-top-2">
              <AlertCircle size={18} className="mr-3 shrink-0" /> {error}
            </div>
          )}

          {/* Student Select */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5">
              <User size={12} /> Select Student
            </label>
            <select
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all appearance-none"
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
            >
              <option value="">Choose a student...</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.name} (Rate: ₹{s.session_rate || 0})</option>
              ))}
            </select>
          </div>

          {/* Month Select */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1.5">
              <Calendar size={12} /> Billing Month
            </label>
            <input
              type="month"
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-500 transition-all"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            />
          </div>

          {/* Preview Section */}
          {selectedStudent && (
            <div className="p-6 bg-blue-50/50 border border-blue-100 rounded-[24px] space-y-4 animate-in zoom-in-95">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Billing Preview</span>
                {loadingPreview && <Loader2 size={14} className="animate-spin text-blue-500" />}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase">Sessions Completed</p>
                  <p className="text-2xl font-bold text-gray-900">{previewData?.sessions ?? '--'}</p>
                </div>
                <div className="space-y-1 text-right">
                  <p className="text-[10px] font-bold text-gray-400 uppercase">Total Amount</p>
                  <p className="text-2xl font-bold text-blue-600">
                    <IndianRupee size={20} className="inline mr-0.5" />
                    {previewData?.amount ?? '--'}
                  </p>
                </div>
              </div>

              {previewData && previewData.sessions === 0 && !loadingPreview && (
                <p className="text-[10px] text-amber-600 font-bold bg-amber-50 p-2 rounded-lg border border-amber-100 flex items-center gap-2">
                  <AlertCircle size={12} /> No billable sessions found for this month.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-6 bg-gray-50/50 border-t border-gray-100 flex gap-3 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-3.5 bg-white border border-gray-200 text-gray-600 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-gray-50 transition-all active:scale-95"
          >
            Cancel
          </button>
          <button
            disabled={loading || !previewData || previewData.sessions === 0}
            onClick={handleGenerate}
            className="flex-1 py-3.5 bg-blue-600 text-white text-xs font-bold uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {loading ? 'Processing...' : 'Generate & Send'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AutomatedBillingModal;
