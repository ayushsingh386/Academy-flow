    -- Add attendance risk threshold to academies
    ALTER TABLE academies 
    ADD COLUMN IF NOT EXISTS attendance_risk_threshold_percent INT DEFAULT 75;

    -- Verify it was added successfully (Optional check)
    -- SELECT column_name, data_type 
    -- FROM information_schema.columns 
    -- WHERE table_name = 'academies' AND column_name = 'attendance_risk_threshold_percent';
