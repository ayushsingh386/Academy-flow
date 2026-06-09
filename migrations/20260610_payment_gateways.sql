-- Add Payment Gateway configuration fields to academies table
ALTER TABLE academies ADD COLUMN swipe_api_key VARCHAR(255);
ALTER TABLE academies ADD COLUMN razorpay_key_id VARCHAR(255);
ALTER TABLE academies ADD COLUMN razorpay_key_secret VARCHAR(255);
ALTER TABLE academies ADD COLUMN payment_gateway_preference VARCHAR(20) DEFAULT 'SWIPE';
