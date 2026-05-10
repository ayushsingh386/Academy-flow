-- Create system_settings table for platform-wide configuration
CREATE TABLE IF NOT EXISTS system_settings (
    id TEXT PRIMARY KEY DEFAULT 'global',
    config JSONB NOT NULL DEFAULT '{
      "trialDays": 14,
      "defaultPlanLimits": {
        "students": 20,
        "coaches": 2
      },
      "featureToggles": {
        "aiFeatures": true,
        "whatsappAutomation": false,
        "tournaments": false
      },
      "maintenanceMode": false
    }',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ensure only one row exists (id must be 'global')
ALTER TABLE system_settings DROP CONSTRAINT IF EXISTS check_single_row;
ALTER TABLE system_settings ADD CONSTRAINT check_single_row CHECK (id = 'global');

-- Initial seed
INSERT INTO system_settings (id) 
VALUES ('global') 
ON CONFLICT (id) DO NOTHING;
