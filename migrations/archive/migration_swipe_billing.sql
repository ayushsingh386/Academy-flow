-- Migration to support Swipe Automated Billing

-- 1. Add session_rate to students table
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS session_rate NUMERIC DEFAULT 0;

-- 2. Add invoice_url and session_count to payments table for tracking
ALTER TABLE payments 
ADD COLUMN IF NOT EXISTS invoice_url TEXT,
ADD COLUMN IF NOT EXISTS session_count INTEGER DEFAULT 0;

COMMENT ON COLUMN students.session_rate IS 'Amount charged per completed session for pay-as-you-go billing';
COMMENT ON COLUMN payments.invoice_url IS 'External Swipe payment link for this invoice';
COMMENT ON COLUMN payments.session_count IS 'Number of sessions billed in this transaction';
