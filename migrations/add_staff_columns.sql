-- Migration: Add missing columns to staff table
-- Run this in Supabase SQL Editor

ALTER TABLE staff ADD COLUMN IF NOT EXISTS experience_years INT DEFAULT 0;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS specialization VARCHAR(255);
