import React, { useRef, useState } from 'react';
import { X, Download, CheckCircle } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface Payment {
  id: string;
  studentName: string;
  amount: number;
  dueDate: string;
  paymentDate: string | null;
  status: string;
  reference_id?: string | null;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  payment: Payment | null;
  academyName?: string;
}

const InvoiceModal: React.FC<Props> = ({ isOpen, onClose, payment, academyName = "Academy Management" }) => {
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  if (!isOpen || !payment) return null;

  const handleDownloadPDF = async () => {
    if (!invoiceRef.current) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Invoice_${payment.studentName.replace(/\s+/g, '_')}_${payment.id.substring(0, 8)}.pdf`);
    } catch (error) {
      console.error('Invoice generation failed:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/60 rounded-[2.5rem] shadow-[0_30px_70px_-15px_rgba(0,0,0,0.7)] flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="flex justify-between items-center px-10 py-6 border-b border-slate-700/60 shrink-0">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
               <span className="text-white font-bold text-xl italic">I</span>
             </div>
             <h2 className="text-xl font-bold text-white tracking-tight uppercase">Invoice Preview</h2>
          </div>
          <div className="flex items-center gap-4">
             <button 
               onClick={handleDownloadPDF}
               disabled={isGenerating}
               className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl font-bold text-sm hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 disabled:opacity-50"
             >
                {isGenerating ? (
                   <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                ) : <Download size={18} className="mr-2" />}
                Download PDF
             </button>
             <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-700 transition-all">
                <X size={24} />
             </button>
          </div>
        </div>

        {/* Invoice Content Area */}
        <div className="flex-1 overflow-y-auto p-10 bg-slate-800/40 flex justify-center" data-lenis-prevent>
          <div 
            ref={invoiceRef}
            className="w-[210mm] min-h-[297mm] bg-white shadow-2xl p-16 flex flex-col font-sans text-gray-800"
            style={{ boxSizing: 'border-box' }}
          >
            {/* Invoice Top Branding */}
            <div className="flex justify-between items-start mb-16">
               <div>
                  <h1 className="text-3xl font-bold text-blue-600 tracking-tighter uppercase mb-2">{academyName}</h1>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Premium Coaching & Excellence</p>
                  <div className="mt-6 text-sm text-gray-500 leading-relaxed font-medium">
                    123 Academy Avenue, Suite 101<br />
                    Strategy Park, City 400001<br />
                    contact@academy.com
                  </div>
               </div>
               <div className="text-right">
                  <div className="text-5xl font-bold text-gray-100 tracking-tighter leading-none mb-4">INVOICE</div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Invoice Date</p>
                    <p className="font-bold text-gray-800">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                  </div>
               </div>
            </div>

            <hr className="border-gray-100 mb-12" />

            {/* Bill To & Info */}
            <div className="grid grid-cols-2 gap-12 mb-16">
               <div>
                  <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">Bill To</h3>
                  <p className="text-xl font-bold text-gray-900 mb-2">{payment.studentName}</p>
                  <p className="text-sm text-gray-500 font-medium">Student Registered Member</p>
                  <p className="text-sm text-gray-500 font-medium mt-1">Academy Excellence Program</p>
               </div>
               <div className="grid grid-cols-2 gap-6 bg-gray-50 p-6 rounded-3xl border border-gray-100">
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Receipt #</p>
                    <p className="text-sm font-bold text-gray-800">INV-{payment.id.substring(0, 8).toUpperCase()}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Status</p>
                    <p className={`text-sm font-bold ${payment.status === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {payment.status}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Due Date</p>
                    <p className="text-sm font-bold text-gray-800">{new Date(payment.dueDate).toLocaleDateString()}</p>
                  </div>
                  {payment.paymentDate && (
                    <div className="space-y-1">
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Paid On</p>
                      <p className="text-sm font-bold text-gray-800">{new Date(payment.paymentDate).toLocaleDateString()}</p>
                    </div>
                  )}
               </div>
            </div>

            {/* Table */}
            <table className="w-full mb-16">
               <thead>
                  <tr className="border-b-2 border-gray-900">
                    <th className="py-4 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Description</th>
                    <th className="py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Qty</th>
                    <th className="py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Price</th>
                    <th className="py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-6">
                       <p className="font-bold text-gray-900">Monthly Coaching Subscription</p>
                       <p className="text-xs text-gray-500 font-medium mt-1">Professional Training & Analysis Sessions</p>
                    </td>
                    <td className="py-6 text-right font-bold text-gray-900">1</td>
                    <td className="py-6 text-right font-bold text-gray-900">₹{payment.amount.toLocaleString()}</td>
                    <td className="py-6 text-right font-bold text-gray-900 text-lg">₹{payment.amount.toLocaleString()}</td>
                  </tr>
               </tbody>
            </table>

            {/* Summary */}
            <div className="flex justify-end mb-24">
               <div className="w-72 space-y-4">
                  <div className="flex justify-between text-sm font-medium text-gray-500">
                    <span>Subtotal</span>
                    <span>₹{payment.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium text-gray-500">
                    <span>Discount (0%)</span>
                    <span>₹0.00</span>
                  </div>
                  <hr className="border-gray-100" />
                  <div className="flex justify-between items-center py-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Grand Total</span>
                    <span className="text-3xl font-bold text-gray-900">₹{payment.amount.toLocaleString()}</span>
                  </div>
                  {payment.status === 'PAID' && (
                    <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-center flex items-center justify-center gap-2 font-bold text-[10px] uppercase tracking-widest border border-emerald-100">
                       <CheckCircle size={14} /> Amount Paid Successfully
                    </div>
                  )}
               </div>
            </div>

            {/* Footer */}
            <div className="mt-auto pt-16 border-t border-gray-100 flex justify-between items-center">
               <div className="text-[9px] font-bold text-gray-300 uppercase tracking-[0.2em]">Authorized Signature</div>
               <div className="text-right">
                  <p className="text-xs font-bold text-gray-500">Thank you for choosing us</p>
                  <p className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-1">Empowering the next generation</p>
               </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;
