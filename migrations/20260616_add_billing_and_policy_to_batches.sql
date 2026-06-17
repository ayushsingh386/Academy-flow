-- Migration: Add billing and policy columns to batches table
ALTER TABLE batches
ADD COLUMN IF NOT EXISTS billing_charges_mode VARCHAR(50) DEFAULT 'RECURRING_SESSIONS',
ADD COLUMN IF NOT EXISTS session_charge NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS carry_forward_policy VARCHAR(50) DEFAULT 'NOT_ALLOWED';
