import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const SWIPE_API_URL = process.env.SWIPE_API_URL || 'https://app.getswipe.in/api/partner/v1/doc';
const SWIPE_API_KEY = process.env.SWIPE_API_KEY;

export interface SwipeCustomer {
  id: string; // Internal Student ID
  name: string;
  phone?: string; // Parent contact
  email?: string; // Parent contact
}

export interface SwipeInvoiceItem {
  id: string; // e.g. "fee_tuition"
  name: string; // e.g. "Tuition Fee"
  item_type: string; // "goods" or "service"
  quantity: number;
  unit_price: number;
  tax_rate: number;
  price_with_tax: number;
  net_amount: number;
  total_amount: number;
}

export interface SwipeInvoiceRequest {
  document_type: "invoice";
  document_date: string; // DD-MM-YYYY
  due_date: string; // DD-MM-YYYY
  customer: SwipeCustomer;
  items: SwipeInvoiceItem[];
  notes?: string;
}

export const swipeService = {
  /**
   * Create an invoice on Swipe
   * @param data Invoice request data
   */
  createInvoice: async (data: SwipeInvoiceRequest) => {
    if (!SWIPE_API_KEY) {
      console.warn('SWIPE_API_KEY not configured.');
      return null;
    }

    try {
      const response = await axios.post(SWIPE_API_URL, data, {
        headers: {
          'Authorization': `Bearer ${SWIPE_API_KEY}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data;
    } catch (error: any) {
      console.error('[Swipe API Error] Failed to create invoice:', error.response?.data || error.message);
      throw new Error('Failed to create Swipe invoice');
    }
  },

  /**
   * (Optional/Fallback) Fetch payment status if polling is needed
   */
  getPaymentStatus: async (invoiceId: string) => {
    if (!SWIPE_API_KEY) return null;
    try {
      // NOTE: Replace with actual GET endpoint if different in Swipe docs.
      // E.g., https://app.getswipe.in/api/partner/v1/doc/{invoiceId}
      const response = await axios.get(`${SWIPE_API_URL}/${invoiceId}`, {
        headers: {
          'Authorization': `Bearer ${SWIPE_API_KEY}`
        }
      });
      return response.data;
    } catch (error: any) {
      console.error('[Swipe API Error] Failed to fetch status:', error.message);
      throw error;
    }
  }
};
