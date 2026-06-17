-- Migration: Add billing_mode to student_enrollments

ALTER TABLE student_enrollments 
ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(50);
