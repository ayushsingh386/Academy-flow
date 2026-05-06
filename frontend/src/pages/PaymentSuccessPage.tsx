import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, ArrowRight, XCircle, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface SessionData {
  sessionId: string;
  status: 'paid' | 'unpaid' | 'no_payment_required';
  amountTotal: number | null;
  currency: string | null;
  metadata: { student_name?: string };
}

const PaymentSuccessPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = searchParams.get('session_id');

  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!sessionId) {
      toast('No session ID found in URL.', 'error');
      setLoading(false);
      return;
    }
    const verify = async () => {
      try {
        const data = await fetchWithAuth(`/stripe/session/${sessionId}`);
        setSession(data as SessionData);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to verify payment';
        setError(message);
        toast(message, 'error');
      } finally {
        setLoading(false);
      }
    };
    verify();
  }, [sessionId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-white">
          <Loader2 size={48} className="animate-spin text-blue-400" />
          <p className="text-slate-400 font-medium animate-pulse">Verifying your payment...</p>
        </div>
      </div>
    );
  }

  const isPaid = session?.status === 'paid';

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className={`rounded-3xl border p-10 flex flex-col items-center text-center animate-in zoom-in-95 duration-500 shadow-2xl ${
          isPaid
            ? 'bg-slate-900 border-emerald-500/30 shadow-emerald-500/10'
            : 'bg-slate-900 border-rose-500/30 shadow-rose-500/10'
        }`}>
          {/* Icon */}
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${
            isPaid ? 'bg-emerald-500/20' : 'bg-rose-500/20'
          }`}>
            {isPaid
              ? <CheckCircle size={40} className="text-emerald-400" />
              : <XCircle size={40} className="text-rose-400" />
            }
          </div>

          {/* Status */}
          <h1 className="text-2xl font-bold text-white tracking-tight mb-2">
            {isPaid ? 'Payment Successful!' : 'Payment Not Confirmed'}
          </h1>
          <p className="text-slate-400 text-sm font-medium mb-8">
            {isPaid
              ? `Thank you${session?.metadata?.student_name ? `, ${session.metadata.student_name}` : ''}! Your academy fee has been received.`
              : error || 'We could not confirm your payment. Please contact support.'}
          </p>

          {/* Amount */}
          {isPaid && session?.amountTotal && (
            <div className="w-full bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5 mb-8">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Amount Paid</p>
              <p className="text-3xl font-bold text-emerald-400">
                ₹{session.amountTotal.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-widest">Transaction ID: {sessionId?.substring(3, 15)}...</p>
            </div>
          )}

          {/* CTA */}
          <button
            onClick={() => navigate('/payments')}
            className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm uppercase tracking-widest transition-all active:scale-95 ${
              isPaid
                ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-900/40'
                : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
            }`}
          >
            View Payments <ArrowRight size={16} />
          </button>

          {isPaid && (
            <p className="text-slate-600 text-xs font-medium mt-4">
              A receipt has been sent to your registered email.
            </p>
          )}
        </div>

        {/* Branding */}
        <p className="text-center text-slate-700 text-xs font-bold mt-6 uppercase tracking-widest">
          Academy Portal · Powered by Stripe
        </p>
      </div>
    </div>
  );
};

export default PaymentSuccessPage;
