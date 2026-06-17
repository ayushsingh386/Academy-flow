 
import React, { useState } from 'react';
import { X, Upload, FileText, Loader2 } from 'lucide-react';
import { useLeads } from '../hooks/useLeads';
import { useToast } from '../context/ToastContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  isPage?: boolean;
}

const ImportLeadsModal: React.FC<Props> = ({ isOpen, onClose, isPage }) => {
  const { bulkAddLeads } = useLeads();
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  

  const downloadTemplate = () => {
    const headers = ['Student Name', 'Parent Name', 'Phone', 'Email', 'Age', 'Level', 'Source', 'Country', 'Timezone'];
    const sampleRow = ['John Doe', 'Jane Doe', '9876543210', 'john@example.com', '12', 'Beginner', 'Website', 'India', 'Asia/Kolkata'];
    const csvContent = [headers.join(','), sampleRow.join(',')].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "leads_import_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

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

  const parseCSV = (file: File) => {
    setIsProcessing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
        
        const results = lines.slice(1).filter(l => l.trim()).map(line => {
          const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
          const lead: any = {};
          headers.forEach((header, index) => {
            // Map common synonyms to our internal field names
            if (header.includes('student') || header === 'name') lead.studentName = values[index];
            else if (header.includes('parent')) lead.parentName = values[index];
            else if (header.includes('phone') || header.includes('mobile')) lead.phone = values[index];
            else if (header.includes('email')) lead.email = values[index];
            else if (header.includes('source')) lead.source = values[index];
            else if (header.includes('age')) lead.student_age = values[index];
            else if (header.includes('level')) lead.student_level = values[index];
            else if (header.includes('country')) lead.country = values[index];
            else if (header.includes('time') || header.includes('zone')) lead.timezone = values[index];
          });

          return lead;
        });

        // Filter out incomplete rows
        const validResults = results.filter(r => r.studentName && r.phone);
        if (validResults.length === 0) {
          throw new Error("No valid lead data found. Ensure headers include 'student name', 'parent name', and 'phone'.");
        }

        setData(validResults);
      } catch (err: any) {
        toast(err.message, 'error');
        setFile(null);
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (data.length === 0) return;

    try {
      setIsUploading(true);
      await bulkAddLeads(data);
      toast(`Successfully imported ${data.length} leads!`, 'success');
      setTimeout(() => {
        onClose();
        
        setFile(null);
        setData([]);
      }, 2000);
    } catch (err: any) {
      toast(err.message || "Failed to import leads", 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const containerClass = isPage
    ? "w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden mx-auto my-4 animate-in fade-in duration-300"
    : "w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in duration-300";

  const formMarkup = (
    <div className={containerClass} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
      <div className="px-10 py-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight uppercase">Bulk Import Leads</h2>
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-1">CSV Connector</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 text-gray-400 hover:text-gray-900 transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="p-10 space-y-8">
        {!file ? (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-gray-200 rounded-[2rem] p-12 text-center hover:border-blue-400 transition-all group cursor-pointer relative">
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Upload size={32} />
              </div>
              <h3 className="font-bold text-slate-900 uppercase tracking-widest text-sm mb-2">Drop your CSV here</h3>
              <p className="text-xs text-slate-400 font-medium">Headers should include: Student Name, Parent Name, Phone, Email, Age, Level, Country, Timezone</p>
            </div>
            <div className="text-center">
              <button 
                type="button"
                onClick={downloadTemplate}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1.5"
              >
                <FileText size={14} />
                Download Template CSV
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-6 bg-slate-900 rounded-[1.5rem] text-white shadow-xl shadow-slate-200">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-xl">
                  <FileText size={24} />
                </div>
                <div>
                  <p className="font-bold text-sm truncate max-w-[200px]">{file.name}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {isProcessing ? 'Analyzing...' : `${data.length} Valid rows detected`}
                  </p>
                </div>
              </div>
              {!isUploading && (
                <button 
                  onClick={() => { setFile(null); setData([]); }}
                  className="text-[10px] font-bold uppercase text-slate-400 hover:text-white transition-colors"
                >
                  Change
                </button>
              )}
            </div>

            {data.length > 0 && (
              <div className="bg-gray-50 rounded-2xl p-4 max-h-40 overflow-y-auto border border-gray-100">
                <table className="w-full text-[10px] font-bold text-gray-500">
                  <thead className="text-blue-600 uppercase tracking-widest">
                    <tr>
                      <th className="text-left py-2">Row</th>
                      <th className="text-left py-2">Student</th>
                      <th className="text-left py-2">Phone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200/50">
                    {data.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        <td className="py-2">#{i+1}</td>
                        <td className="py-2 text-gray-900">{r.studentName}</td>
                        <td className="py-2 font-mono">{r.phone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.length > 5 && <p className="text-center mt-3 text-[9px] uppercase tracking-widest font-bold text-gray-400">And {data.length - 5} more...</p>}
              </div>
            )}
          </div>
        )}

        <div className="flex gap-4">
          <button 
            type="button"
            onClick={onClose}
            className="flex-1 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleImport}
            disabled={!file || data.length === 0 || isUploading || isProcessing}
            className="flex-[2] py-4 bg-blue-600 text-white font-bold text-[10px] uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-blue-500/20 hover:bg-blue-700 active:scale-95 transition-all disabled:bg-slate-300 disabled:shadow-none flex items-center justify-center gap-3"
          >
            {isUploading ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                Uploading...
              </>
            ) : 'Commence Import'}
          </button>
        </div>
      </div>
    </div>
  );

  if (isPage) {
    return formMarkup;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md px-4 animate-in fade-in duration-300">
      {formMarkup}
    </div>
  );
};

export default ImportLeadsModal;
