import React, { useState } from 'react';
import { X, FileText, Loader2, Sparkles } from 'lucide-react';
import { API_URL, fetchWithAuth } from '../lib/api';
import { useLeads } from '../hooks/useLeads';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  isPage?: boolean;
}

const ScrapeLeadsModal: React.FC<Props> = ({ isOpen, onClose, isPage }) => {
  const { refreshLeads } = useLeads();
  const [file, setFile] = useState<File | null>(null);
  const [extractedData, setExtractedData] = useState<any>(null);
  const [isScraping, setIsScraping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith('.pdf')) {
      toast("Please upload a valid PDF file", 'error');
      return;
    }

    setFile(selectedFile);
    
    setExtractedData(null);
    
    // Start Scraping
    try {
      setIsScraping(true);
      const formData = new FormData();
      formData.append('file', selectedFile);

      // Perform multipart upload
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      let academyId = session?.user?.user_metadata?.academy_id;

      // Sanitize academyId
      if (!academyId || academyId === 'undefined' || academyId === 'null') {
          academyId = '00000000-0000-0000-0000-000000000000';
      }

      const response = await fetch(`${API_URL}/leads/scrape-pdf`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-academy-id': academyId
        },
        body: formData
      });

      const json = await response.json();
      if (!response.ok) throw new Error(json.message || 'Scraping failed');
      
      setExtractedData(json.data);
    } catch (err: any) {
      toast(err.message, 'error');
      setFile(null);
    } finally {
      setIsScraping(false);
    }
  };

  const handleSave = async () => {
    if (!extractedData) return;

    try {
      setIsSaving(true);
      await fetchWithAuth('/leads', {
        method: 'POST',
        body: JSON.stringify(extractedData)
      });
      toast("Lead captured successfully!", 'success');
      refreshLeads();
      setTimeout(() => {
        onClose();
        
        setFile(null);
        setExtractedData(null);
      }, 2000);
    } catch (err: any) {
      toast(err.message || "Failed to save lead", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const containerClass = isPage
    ? "w-full max-w-2xl bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden mx-auto my-4 animate-in fade-in duration-300"
    : "w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in duration-300";

  const formMarkup = (
    <div className={containerClass} {...(!isPage ? { 'data-lenis-prevent': true } : {})}>
      <div className="px-10 py-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight uppercase flex items-center gap-2">
            <Sparkles className="text-blue-600" size={20} />
            AI Lead Scraper
          </h2>
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-1">PDF Intelligence</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 text-gray-400 hover:text-gray-900 transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="p-10 space-y-8">
        {!file ? (
          <div className="border-2 border-dashed border-gray-200 rounded-[2rem] p-12 text-center hover:border-blue-400 transition-all group cursor-pointer relative">
            <input 
              type="file" 
              accept=".pdf" 
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
              <FileText size={32} />
            </div>
            <h3 className="font-bold text-slate-900 uppercase tracking-widest text-sm mb-2">Upload Lead PDF</h3>
            <p className="text-xs text-slate-400 font-medium">Extract name, phone, and email automatically.</p>
          </div>
        ) : isScraping ? (
          <div className="py-12 flex flex-col items-center justify-center gap-4">
             <div className="relative">
                <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                <Sparkles className="absolute inset-0 m-auto text-blue-600 animate-pulse" size={24} />
             </div>
             <p className="font-bold text-[10px] uppercase tracking-[0.3em] text-blue-600 animate-pulse">Analyzing Document Layers...</p>
          </div>
        ) : extractedData ? (
          <div className="space-y-6">
             <div className="p-6 bg-slate-50 border border-slate-100 rounded-[2rem] space-y-4 shadow-inner">
                <div className="flex items-center justify-between border-b border-white pb-3">
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Extracted Results</span>
                   <div className="flex items-center gap-2">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Confidence</span>
                      <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                         <div 
                            className={cn(
                               "h-full transition-all duration-1000",
                               (extractedData.confidence || 0.5) > 0.8 ? "bg-emerald-500" : (extractedData.confidence || 0.5) > 0.6 ? "bg-amber-500" : "bg-rose-500"
                            )} 
                            style={{ width: `${(extractedData.confidence || 0.5) * 100}%` }}
                         />
                      </div>
                   </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                   <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Student Name</label>
                      <input 
                         type="text"
                         className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                         value={extractedData.student_name}
                         onChange={e => setExtractedData({...extractedData, student_name: e.target.value})}
                      />
                   </div>
                   <div>
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Phone</label>
                      <input 
                         type="tel"
                         className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                         value={extractedData.phone}
                         onChange={e => setExtractedData({...extractedData, phone: e.target.value})}
                      />
                   </div>
                   <div className="col-span-2">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email Address</label>
                      <input 
                         type="email"
                         className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
                         value={extractedData.email}
                         onChange={e => setExtractedData({...extractedData, email: e.target.value})}
                      />
                   </div>
                </div>
             </div>
             
             <p className="text-[9px] text-slate-400 italic text-center px-4">Verify the details above before confirming. AI extraction may occasionally misinterpret formatted text.</p>
          </div>
        ) : null}

        <div className="flex gap-4">
          <button 
            type="button"
            onClick={onClose}
            className="flex-1 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-slate-900 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            disabled={!extractedData || isSaving || isScraping}
            className="flex-[2] py-4 bg-slate-900 text-white font-bold text-[10px] uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-slate-900/10 hover:bg-slate-800 active:scale-95 transition-all disabled:bg-slate-300 disabled:shadow-none flex items-center justify-center gap-3"
          >
            {isSaving ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                Saving...
              </>
            ) : 'Confirm & Capture'}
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

export default ScrapeLeadsModal;
