
-- Refined system settings table with JSONB config for flexibility
DROP TABLE IF EXISTS system_settings;

CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000000',
    config JSONB NOT NULL DEFAULT '{
        "maintenanceMode": false,
        "trialDays": 14,
        "defaultPlanLimits": {
            "students": 50,
            "coaches": 5,
            "batches": 10
        },
        "featureToggles": {
            "aiFeatures": true,
            "whatsappAutomation": false,
            "tournaments": true
        }
    }',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_by UUID REFERENCES auth.users(id)
);

-- Insert initial settings
INSERT INTO system_settings (id)
VALUES ('00000000-0000-0000-0000-000000000000')
ON CONFLICT (id) DO NOTHING;
