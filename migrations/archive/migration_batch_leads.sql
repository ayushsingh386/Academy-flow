-- Leads Section Improvements
ALTER TABLE leads ADD COLUMN IF NOT EXISTS student_age INT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS student_level VARCHAR(50); -- Beginner, Intermediate, Advanced

-- Batch Section Improvements - Days
ALTER TABLE batches ADD COLUMN IF NOT EXISTS days JSONB DEFAULT '[]';

-- Attendance Improvements - Timestamps and Tracking
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS marked_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS marked_by UUID; -- Linked to staff or coach id

-- Syllabus Section Inside Each Batch
CREATE TABLE IF NOT EXISTS batch_syllabus (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    topic VARCHAR(255) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING', -- 'PENDING', 'COMPLETED'
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER update_batch_syllabus_updated_at BEFORE UPDATE ON batch_syllabus FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Index for syllabus queries
CREATE INDEX IF NOT EXISTS idx_batch_syllabus_batch_id ON batch_syllabus(batch_id);
