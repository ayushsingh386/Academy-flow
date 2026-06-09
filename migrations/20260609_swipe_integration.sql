-- Add fields to payments table
ALTER TABLE payments ADD COLUMN IF NOT EXISTS fee_category VARCHAR(50) DEFAULT 'tuition';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS swipe_invoice_id VARCHAR(255);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS partial_amount DECIMAL(10, 2) DEFAULT 0;

-- Create payment_reminders_log for idempotency
CREATE TABLE IF NOT EXISTS payment_reminders_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
  reminder_type VARCHAR(50) NOT NULL, -- e.g., 'T-7', 'T-1', 'T-0', 'T+3'
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(20) DEFAULT 'SENT',
  UNIQUE(payment_id, reminder_type)
);

-- Ensure RLS is enabled and policies are setup if needed
ALTER TABLE payment_reminders_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow academies to see their own reminder logs" ON payment_reminders_log
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM payments p
            WHERE p.id = payment_reminders_log.payment_id
            AND p.academy_id = auth.uid()
        )
    );
