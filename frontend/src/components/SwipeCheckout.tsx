import React, { useState } from 'react';
import { CreditCard, Loader2 } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';

interface Props {
  plan: 'STARTER' | 'GROWTH';
  planLabel: string;
  priceInr: number;
  billingPeriod: 'monthly' | 'annual';
}

const SwipeCheckout: React.FC<Props> = ({ plan, planLabel, priceInr, billingPeriod }) => {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    setLoading(true);
    try {
      // 1. Hit backend to generate a GetSwipe invoice / checkout link
      const data = await fetchWithAuth('/swipe/create-order', {
        method: 'POST',
        body: JSON.stringify({ plan, billing_period: billingPeriod })
      });

      // 2. Redirect user to the Swipe invoice link
      if (data && data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        alert('Invoice link was not generated properly.');
      }
    } catch (err: any) {
      console.error('Checkout error:', err);
      alert(err.message || 'Something went wrong creating the invoice.');
    } finally {
      setLoading(false);
    }
  };

  const amount = billingPeriod === 'annual' ? Math.round(priceInr * 12 * 0.8) : priceInr;

  return (
    <button
      onClick={handleCheckout}
      disabled={loading}
      className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold text-sm uppercase tracking-widest shadow-xl shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:active:scale-100"
    >
      {loading ? (
        <><Loader2 size={16} className="animate-spin" /> Preparing Invoice...</>
      ) : (
        <><CreditCard size={16} className="group-hover:scale-110 transition-transform" /> Upgrade to {planLabel} (₹{amount.toLocaleString()})</>
      )}
    </button>
  );
};

export default SwipeCheckout;
