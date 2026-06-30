import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Upload, FileText, Loader2, Download } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useNavigate } from 'react-router-dom';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  isPage?: boolean;
}

const ImportStudentsModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, isPage }) => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [passwordStrategy, setPasswordStrategy] = useState<'email_link' | 'default_password'>('default_password');
  const [defaultPassword, setDefaultPassword] = useState('Welcome@123');

  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen && !isPage) return null;

  const handleClose = () => {
    if (isPage) navigate('/students');
    else onClose();
  };

  const handleDownloadTemplate = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const csvHeaders = "Name,Age,Parent Name,Phone,Email,Level,Rating,Password\n";
    const csvSample = "Ayush Singh,12,Rajesh Singh,9876543210,ayush@example.com,Beginner,800,Welcome@123\n";
    const blob = new Blob([csvHeaders + csvSample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'student_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Sample CSV template downloaded!', 'info');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith('.csv')) {
      toast("Please upload a valid CSV file", 'error');
      return;
    }

    setFile(selectedFile);
    setData([]);
    parseCSV(selectedFile);
  };

  const parseCSV = (fileToParse: File) => {
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n');
        if (lines.length < 2) throw new Error("CSV file is empty or missing headers");

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));

        const results = lines.slice(1).filter(l => l.trim()).map(line => {
          const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
          const student: any = {};
          headers.forEach((header, index) => {
            if (header.includes('parent')) student.parentName = values[index];
            else if (header === 'name' || (header.includes('name') && !header.includes('parent'))) student.name = values[index];
            else if (header.includes('age')) student.age = parseInt(values[index]) || 0;
            else if (header.includes('phone') || header.includes('mobile')) student.phone = values[index];
            else if (header.includes('email')) student.email = values[index];
            else if (header.includes('level')) student.level = values[index];
            else if (header.includes('rating')) student.rating = parseInt(values[index]) || 800;
            else if (header.includes('password')) student.password = values[index];
          });
          if (!student.password && passwordStrategy === 'default_password') {
            student.password = defaultPassword;
          }
          return student;
        });

        const validResults = results.filter(r => r.name);
        if (validResults.length === 0) {
          throw new Error("No valid student data found. Ensure headers include 'Name'.");
        }

        setData(validResults);
        toast(`Parsed ${validResults.length} students from CSV.`, 'success');
      } catch (err: any) {
        toast(err.message, 'error');
        setFile(null);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsText(fileToParse);
  };

  const handleImport = async () => {
    if (data.length === 0) return;

    try {
      setIsUploading(true);
      await fetchWithAuth('/students/bulk', {
        method: 'POST',
        body: JSON.stringify({ students: data })
      });
      toast(`Successfully imported ${data.length} students!`, 'success');
      onSuccess();
      handleClose();
    } catch (err: any) {
      toast(err.message || "Failed to import students", 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const formMarkup = (
    <div className="space-y-6 pb-16 font-sans max-w-6xl mx-auto">
      {/* Top Back Button matching screenshot */}
      <motion.button
        whileHover={{ x: -3 }}
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={handleClose}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs text-slate-700 shadow-sm transition-all cursor-pointer"
      >
        <ChevronLeft size={16} /> Back
      </motion.button>

      {/* Header Card matching Screenshot with Download Template button */}
      <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm border-t-4 border-t-purple-600 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-extrabold text-purple-600 tracking-tight">Bulk Student Import</h1>
          <p className="text-xs font-semibold text-slate-500 mt-2 max-w-xl leading-relaxed">
            Upload a CSV file to import multiple students at once. Download the template, fill in student data, and upload to get started.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={handleDownloadTemplate}
          className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white px-6 py-3.5 rounded-2xl font-extrabold text-xs flex items-center justify-center gap-2 shadow-md shadow-purple-500/20 transition-all cursor-pointer shrink-0"
        >
          <Download size={16} /> Download Template
        </motion.button>
      </div>

      {/* ── STEP 1: Import Settings matching Screenshot ── */}
      <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-purple-100 text-purple-600 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0">
            1
          </div>
          <h2 className="text-base font-extrabold text-slate-900">Import Settings</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2">
          {/* Password Strategy Radios */}
          <div className="space-y-3">
            <p className="text-xs font-extrabold text-slate-700">Password Strategy</p>
            <div className="space-y-3">
              <label
                onClick={() => setPasswordStrategy('email_link')}
                className="flex items-center gap-3 cursor-pointer select-none"
              >
                <input
                  type="radio"
                  name="strategy"
                  checked={passwordStrategy === 'email_link'}
                  onChange={() => setPasswordStrategy('email_link')}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Email sign-in link — students set their own password
                </span>
              </label>
              <label
                onClick={() => setPasswordStrategy('default_password')}
                className="flex items-center gap-3 cursor-pointer select-none"
              >
                <input
                  type="radio"
                  name="strategy"
                  checked={passwordStrategy === 'default_password'}
                  onChange={() => setPasswordStrategy('default_password')}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Set default password — students can log in immediately
                </span>
              </label>
            </div>
          </div>

          {/* Default Password Input */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-slate-700">
              Default Password <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={passwordStrategy !== 'default_password'}
              value={defaultPassword}
              onChange={e => setDefaultPassword(e.target.value)}
              className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl text-sm font-semibold outline-none focus:ring-4 focus:ring-purple-500/10 focus:border-purple-300 transition-all disabled:bg-slate-50 disabled:text-slate-400"
            />
            <p className="text-[11px] font-semibold text-slate-400 leading-tight">
              Applied to all rows. If a row has its own <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-600 font-mono">password</code> column, that takes priority.
            </p>
          </div>
        </div>
      </div>

      {/* ── STEP 2: Upload CSV File matching Screenshot ── */}
      <div className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-purple-100 text-purple-600 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0">
            2
          </div>
          <h2 className="text-base font-extrabold text-slate-900">Upload CSV File</h2>
        </div>

        {!file ? (
          <div className="border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center flex flex-col items-center justify-center hover:border-purple-300 transition-all relative group cursor-pointer">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer z-10"
            />
            <div className="w-14 h-14 bg-purple-50 text-purple-500 rounded-full flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Upload size={28} />
            </div>
            <p className="text-sm font-extrabold text-slate-800">
              Drag & drop your CSV file here, or click to browse
            </p>
            <p className="text-xs font-semibold text-slate-400 mt-1">
              Only .csv files are accepted
            </p>
            <p className="text-xs font-semibold text-slate-500 mt-2 z-20 relative">
              Don't have a template?{' '}
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="text-purple-600 font-bold underline hover:text-purple-700 cursor-pointer"
              >
                Download it here
              </button>
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-6 bg-slate-900 rounded-2xl text-white shadow-lg">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-xl">
                  <FileText size={24} />
                </div>
                <div>
                  <p className="font-bold text-sm truncate max-w-xs">{file.name}</p>
                  <p className="text-xs font-semibold text-slate-400 mt-0.5">
                    {isProcessing ? 'Analyzing file...' : `${data.length} valid student records detected`}
                  </p>
                </div>
              </div>
              {!isUploading && (
                <button
                  type="button"
                  onClick={() => { setFile(null); setData([]); }}
                  className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-extrabold text-white transition-colors cursor-pointer"
                >
                  Change File
                </button>
              )}
            </div>

            <div className="flex justify-end">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleImport}
                disabled={isUploading || isProcessing || data.length === 0}
                className="px-8 py-3.5 bg-purple-600 text-white rounded-2xl font-extrabold text-xs shadow-lg shadow-purple-500/20 hover:bg-purple-700 disabled:opacity-50 transition-all cursor-pointer flex items-center gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Importing...
                  </>
                ) : (
                  `Start Student Import (${data.length})`
                )}
              </motion.button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (isPage) return formMarkup;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto" data-lenis-prevent>
      <div className="w-full max-w-5xl my-8">
        {formMarkup}
      </div>
    </div>
  );
};

export default ImportStudentsModal;
