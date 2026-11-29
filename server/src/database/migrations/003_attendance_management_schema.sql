-- =====================================================================
-- MODULE 02: COMPLETE STUDENT ATTENDANCE MANAGEMENT SYSTEM
-- MIGRATION: 003_attendance_management_schema.sql
-- TARGET: SUPABASE POSTGRESQL
-- =====================================================================

-- 1. Extend Attendance Sessions with Timetable linkage, timing & audit metadata
ALTER TABLE attendance_sessions
    ADD COLUMN IF NOT EXISTS timetable_entry_id UUID REFERENCES timetable_schedule_entries(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS start_time TIME,
    ADD COLUMN IF NOT EXISTS end_time TIME,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'completed',
    ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 2. Extend Attendance Records with timestamps, marking audit & arrival/departure times
ALTER TABLE attendance_records
    ADD COLUMN IF NOT EXISTS arrival_time TIME,
    ADD COLUMN IF NOT EXISTS departure_time TIME,
    ADD COLUMN IF NOT EXISTS marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS marked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 3. Attendance Policies Table (Configurable institutional rules, shortage thresholds & leave counting)
CREATE TABLE IF NOT EXISTS attendance_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT REFERENCES academic_years(id) ON DELETE CASCADE,
    policy_name VARCHAR(150) NOT NULL DEFAULT 'Standard College Attendance Policy',
    minimum_percentage NUMERIC(5,2) NOT NULL DEFAULT 75.00,
    warning_percentage NUMERIC(5,2) NOT NULL DEFAULT 80.00,
    critical_percentage NUMERIC(5,2) NOT NULL DEFAULT 65.00,
    count_approved_leaves_as_present BOOLEAN NOT NULL DEFAULT TRUE,
    count_od_as_present BOOLEAN NOT NULL DEFAULT TRUE,
    count_medical_leave_as_present BOOLEAN NOT NULL DEFAULT TRUE,
    count_late_as_present_ratio NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    late_grace_minutes INT NOT NULL DEFAULT 15,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Student Leave Requests Table (Formal medical, emergency, and duty leave workflows)
CREATE TABLE IF NOT EXISTS student_leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('medical', 'personal', 'family_emergency', 'official_duty', 'other')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    description TEXT,
    document_url TEXT,
    emergency_contact VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_leave_dates_valid CHECK (end_date >= start_date)
);

-- 5. Extend Attendance Correction Requests Table
ALTER TABLE attendance_correction_requests
    ADD COLUMN IF NOT EXISTS attendance_record_id BIGINT REFERENCES attendance_records(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS requested_status VARCHAR(30) DEFAULT 'present',
    ADD COLUMN IF NOT EXISTS previous_status VARCHAR(30) DEFAULT 'absent',
    ADD COLUMN IF NOT EXISTS period INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

-- 6. Attendance Audit Logs (Full immutable history of changes, corrections, and manual overrides)
CREATE TABLE IF NOT EXISTS attendance_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_record_id BIGINT REFERENCES attendance_records(id) ON DELETE SET NULL,
    session_id UUID REFERENCES attendance_sessions(id) ON DELETE SET NULL,
    student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL CHECK (action IN ('created', 'updated', 'corrected', 'deleted', 'bulk_marked')),
    previous_values JSONB,
    new_values JSONB,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Student Late Arrivals Tracking
CREATE TABLE IF NOT EXISTS student_late_arrivals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    attendance_session_id UUID REFERENCES attendance_sessions(id) ON DELETE SET NULL,
    arrival_date DATE NOT NULL,
    arrival_time TIME NOT NULL,
    minutes_late INT DEFAULT 0,
    reason TEXT,
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Student Early Departures Tracking
CREATE TABLE IF NOT EXISTS student_early_departures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    attendance_session_id UUID REFERENCES attendance_sessions(id) ON DELETE SET NULL,
    departure_date DATE NOT NULL,
    departure_time TIME NOT NULL,
    reason TEXT NOT NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_date ON attendance_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_scope ON attendance_sessions(branch_id, year_id, section_id);
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_timetable ON attendance_sessions(timetable_entry_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_session ON attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_status ON attendance_records(status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_student ON student_leave_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON student_leave_requests(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON student_leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_attendance_audit_record ON attendance_audit_logs(attendance_record_id);
CREATE INDEX IF NOT EXISTS idx_attendance_audit_session ON attendance_audit_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_late_arrivals_student ON student_late_arrivals(student_id, arrival_date);
CREATE INDEX IF NOT EXISTS idx_early_departures_student ON student_early_departures(student_id, departure_date);
