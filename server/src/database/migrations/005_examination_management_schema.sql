-- =====================================================================
-- MODULE 04: EXAMINATION MANAGEMENT & OPERATIONS SYSTEM
-- MIGRATION: 005_examination_management_schema.sql
-- TARGET: SUPABASE POSTGRESQL
-- =====================================================================

-- 1. Extend examinations table with registration windows, description, instructions and status
ALTER TABLE examinations
    ADD COLUMN IF NOT EXISTS name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS registration_start DATE,
    ADD COLUMN IF NOT EXISTS registration_end DATE,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'draft',
    ADD COLUMN IF NOT EXISTS instructions TEXT,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Ensure examination name has fallback to title if name is null
UPDATE examinations SET name = title WHERE name IS NULL AND title IS NOT NULL;

-- 2. Examination Applicable Cohort Groups (Branches, Years, Sections covered by the exam)
CREATE TABLE IF NOT EXISTS examination_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_id, branch_id, year_id, section_id)
);

-- 3. Extend examination_subjects table with duration, branch/year/section scope, instructions & status
ALTER TABLE examination_subjects
    ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS year_id INT REFERENCES years(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS section_id INT REFERENCES sections(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS duration_minutes INT DEFAULT 180,
    ADD COLUMN IF NOT EXISTS examination_mode VARCHAR(30) DEFAULT 'theory',
    ADD COLUMN IF NOT EXISTS instructions TEXT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'scheduled';

-- 4. Examination Registrations & Eligibility
CREATE TABLE IF NOT EXISTS examination_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    registration_status VARCHAR(30) NOT NULL DEFAULT 'registered' CHECK (registration_status IN ('registered', 'approved', 'withdrawn', 'pending')),
    eligibility_status VARCHAR(30) NOT NULL DEFAULT 'eligible' CHECK (eligibility_status IN ('eligible', 'ineligible', 'pending_review', 'exempted', 'special_approval')),
    registration_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_id, student_id)
);

-- 5. Examination Eligibility Checks (Audit trail of attendance, assessments, fee clearance)
CREATE TABLE IF NOT EXISTS examination_eligibility_checks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    check_type VARCHAR(50) NOT NULL CHECK (check_type IN ('attendance_minimum', 'internal_assessment', 'fees_clearance', 'conduct')),
    check_status VARCHAR(30) NOT NULL CHECK (check_status IN ('passed', 'failed', 'exempted', 'pending')),
    reason TEXT,
    checked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- 6. Dedicated Examination Halls
CREATE TABLE IF NOT EXISTS examination_halls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hall_name VARCHAR(100) NOT NULL,
    building VARCHAR(100) NOT NULL,
    floor INT NOT NULL DEFAULT 1,
    room_number VARCHAR(50) NOT NULL,
    capacity INT NOT NULL DEFAULT 40,
    facilities TEXT,
    availability_status VARCHAR(30) NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'maintenance', 'occupied')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(building, room_number)
);

-- 7. Examination Hall Allocations
CREATE TABLE IF NOT EXISTS examination_hall_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_subject_id INT NOT NULL REFERENCES examination_subjects(id) ON DELETE CASCADE,
    examination_hall_id UUID NOT NULL REFERENCES examination_halls(id) ON DELETE CASCADE,
    allocated_capacity INT NOT NULL DEFAULT 40,
    allocation_status VARCHAR(30) NOT NULL DEFAULT 'allocated' CHECK (allocation_status IN ('allocated', 'completed', 'cancelled')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_subject_id, examination_hall_id)
);

-- 8. Examination Student Seating Arrangements
CREATE TABLE IF NOT EXISTS examination_seating (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hall_allocation_id UUID NOT NULL REFERENCES examination_hall_allocations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    row_number INT NOT NULL,
    seat_number INT NOT NULL,
    allocation_method VARCHAR(30) NOT NULL DEFAULT 'sequential' CHECK (allocation_method IN ('sequential', 'alternating_branches', 'randomized', 'manual')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hall_allocation_id, student_id),
    UNIQUE(hall_allocation_id, row_number, seat_number)
);

-- 9. Official Hall Tickets
CREATE TABLE IF NOT EXISTS hall_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    verification_token_hash VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'withheld', 'cancelled')),
    generated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    version_number INT NOT NULL DEFAULT 1,
    UNIQUE(examination_id, student_id)
);

-- 10. Examination Invigilators Assignment
CREATE TABLE IF NOT EXISTS examination_invigilators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_subject_id INT NOT NULL REFERENCES examination_subjects(id) ON DELETE CASCADE,
    hall_allocation_id UUID NOT NULL REFERENCES examination_hall_allocations(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    duty_role VARCHAR(50) NOT NULL DEFAULT 'hall_invigilator' CHECK (duty_role IN ('chief_superintendent', 'deputy_superintendent', 'hall_invigilator', 'assistant_invigilator', 'practical_examiner', 'relieving_staff')),
    reporting_time TIME NOT NULL,
    assignment_status VARCHAR(30) NOT NULL DEFAULT 'assigned' CHECK (assignment_status IN ('assigned', 'acknowledged', 'reported_absent', 'reassigned', 'completed')),
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_subject_id, faculty_id)
);

-- 11. Examination Attendance Sessions (Exam Day)
CREATE TABLE IF NOT EXISTS examination_attendance_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_subject_id INT NOT NULL REFERENCES examination_subjects(id) ON DELETE CASCADE,
    hall_allocation_id UUID NOT NULL REFERENCES examination_hall_allocations(id) ON DELETE CASCADE,
    session_status VARCHAR(30) NOT NULL DEFAULT 'in_progress' CHECK (session_status IN ('in_progress', 'submitted', 'locked')),
    submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ,
    UNIQUE(examination_subject_id, hall_allocation_id)
);

-- 12. Examination Attendance Records
CREATE TABLE IF NOT EXISTS examination_attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_session_id UUID NOT NULL REFERENCES examination_attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    attendance_status VARCHAR(30) NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present', 'absent', 'late', 'withheld', 'exempted', 'special_permission')),
    arrival_time TIME,
    departure_time TIME,
    answer_sheet_status VARCHAR(30) NOT NULL DEFAULT 'collected' CHECK (answer_sheet_status IN ('collected', 'not_submitted', 'damaged', 'withheld')),
    remarks TEXT,
    marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(attendance_session_id, student_id)
);

-- 13. Examination Material Logs
CREATE TABLE IF NOT EXISTS examination_material_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_subject_id INT NOT NULL REFERENCES examination_subjects(id) ON DELETE CASCADE,
    hall_allocation_id UUID NOT NULL REFERENCES examination_hall_allocations(id) ON DELETE CASCADE,
    material_type VARCHAR(50) NOT NULL CHECK (material_type IN ('main_answer_book', 'supplementary_sheet', 'question_paper_packet', 'graph_sheet')),
    quantity_issued INT NOT NULL DEFAULT 0,
    quantity_returned INT NOT NULL DEFAULT 0,
    damaged_quantity INT NOT NULL DEFAULT 0,
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. Malpractice & Examination Incidents
CREATE TABLE IF NOT EXISTS examination_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    examination_subject_id INT REFERENCES examination_subjects(id) ON DELETE SET NULL,
    student_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
    hall_id UUID REFERENCES examination_halls(id) ON DELETE SET NULL,
    incident_type VARCHAR(50) NOT NULL CHECK (incident_type IN ('suspected_malpractice', 'unauthorized_materials', 'misconduct', 'identity_mismatch', 'hall_disruption', 'emergency')),
    description TEXT NOT NULL,
    evidence_path TEXT,
    reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
    review_status VARCHAR(30) NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review', 'under_investigation', 'penalized', 'exonerated', 'resolved')),
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolution TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ
);

-- 15. Examination Schedule Versions (Audit of Rescheduling)
CREATE TABLE IF NOT EXISTS examination_schedule_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    version_number INT NOT NULL DEFAULT 1,
    previous_schedule JSONB,
    updated_schedule JSONB,
    reason TEXT NOT NULL,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Examination Query Performance
CREATE INDEX IF NOT EXISTS idx_exam_dates ON examinations(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_exam_subjects_date ON examination_subjects(exam_date, start_time);
CREATE INDEX IF NOT EXISTS idx_exam_registrations_student ON examination_registrations(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_registrations_exam ON examination_registrations(examination_id);
CREATE INDEX IF NOT EXISTS idx_hall_allocations_subject ON examination_hall_allocations(examination_subject_id);
CREATE INDEX IF NOT EXISTS idx_seating_student ON examination_seating(student_id);
CREATE INDEX IF NOT EXISTS idx_invigilator_faculty ON examination_invigilators(faculty_id);
CREATE INDEX IF NOT EXISTS idx_exam_incidents_exam ON examination_incidents(examination_id);
