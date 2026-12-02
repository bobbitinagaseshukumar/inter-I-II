-- =====================================================================
-- Migration 026: Complete Faculty / Lecturer Management System Schema
-- Safely extends canonical faculty_profiles, departments, and college_expenses
-- while reusing faculty_assignments, faculty_assignment_history,
-- section_teacher_assignments, section_subject_assignments, subjects,
-- and timetable_entries without duplicating any canonical master record.
-- =====================================================================

-- 1. Safely extend canonical faculty_profiles (UUID PK)
ALTER TABLE faculty_profiles
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS profile_photo_url TEXT,
    ADD COLUMN IF NOT EXISTS date_of_birth DATE,
    ADD COLUMN IF NOT EXISTS gender VARCHAR(30),
    ADD COLUMN IF NOT EXISTS blood_group VARCHAR(15),
    ADD COLUMN IF NOT EXISTS personal_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS official_email VARCHAR(200),
    ADD COLUMN IF NOT EXISTS present_address TEXT,
    ADD COLUMN IF NOT EXISTS permanent_address TEXT,
    ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(120),
    ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50) NOT NULL DEFAULT 'Permanent',
    ADD COLUMN IF NOT EXISTS employment_status VARCHAR(40) NOT NULL DEFAULT 'Active',
    ADD COLUMN IF NOT EXISTS previous_institution VARCHAR(250),
    ADD COLUMN IF NOT EXISTS previous_designation VARCHAR(150),
    ADD COLUMN IF NOT EXISTS max_weekly_periods INT NOT NULL DEFAULT 24 CHECK (max_weekly_periods BETWEEN 1 AND 60),
    ADD COLUMN IF NOT EXISTS max_daily_periods INT NOT NULL DEFAULT 6 CHECK (max_daily_periods BETWEEN 1 AND 12),
    ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Backfill official_email from linked users where null
UPDATE faculty_profiles fp
SET official_email = u.email
FROM users u
WHERE fp.user_id = u.id AND fp.official_email IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_faculty_emp_code_inst
    ON faculty_profiles(COALESCE(institution_id, 1), UPPER(TRIM(employee_code)))
    WHERE is_deleted = FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_faculty_official_email
    ON faculty_profiles(LOWER(TRIM(official_email)))
    WHERE official_email IS NOT NULL AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_fp_dept ON faculty_profiles(department_id);
CREATE INDEX IF NOT EXISTS idx_fp_status ON faculty_profiles(employment_status, is_active, is_deleted);
CREATE INDEX IF NOT EXISTS idx_fp_joining ON faculty_profiles(date_of_joining DESC);

-- 2. Safely extend canonical departments (INT PK)
ALTER TABLE departments
    ADD COLUMN IF NOT EXISTS institution_id INT REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS head_faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_departments_code ON departments(UPPER(TRIM(code)));

-- 3. Faculty Educational Qualifications (1:N normalized)
CREATE TABLE IF NOT EXISTS faculty_qualifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    degree VARCHAR(150) NOT NULL,
    specialization VARCHAR(150),
    institution VARCHAR(250) NOT NULL,
    university VARCHAR(250),
    completion_year INT,
    percentage_or_cgpa VARCHAR(50),
    certificate_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fq_faculty ON faculty_qualifications(faculty_id);

-- 4. Multi-Department & Coordinator Assignments
CREATE TABLE IF NOT EXISTS faculty_department_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    department_id INT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    is_coordinator BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(faculty_id, department_id)
);

-- 5. Faculty Branch Assignments (Academic Year Scoped + History Preserved)
CREATE TABLE IF NOT EXISTS faculty_branch_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    role_title VARCHAR(100) DEFAULT 'Lecturer',
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_fac_branch_ay
    ON faculty_branch_assignments(faculty_id, branch_id, academic_year_id)
    WHERE UPPER(status) = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_fba_faculty ON faculty_branch_assignments(faculty_id, status);
CREATE INDEX IF NOT EXISTS idx_fba_branch_ay ON faculty_branch_assignments(branch_id, academic_year_id);

-- 6. Private Faculty Documents & Verification Workflow
CREATE TABLE IF NOT EXISTS faculty_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    document_type VARCHAR(80) NOT NULL,
    document_title VARCHAR(200) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    storage_bucket VARCHAR(120) DEFAULT 'erp-private',
    storage_path TEXT NOT NULL,
    mime_type VARCHAR(120),
    file_size_bytes BIGINT,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    verification_remarks TEXT,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fdoc_fac ON faculty_documents(faculty_id, verification_status);

-- 7. Employment Status History
CREATE TABLE IF NOT EXISTS faculty_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    reason TEXT NOT NULL,
    effective_date DATE DEFAULT CURRENT_DATE,
    changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Separate Employee Faculty Attendance (Distinct from student attendance_records)
CREATE TABLE IF NOT EXISTS faculty_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT NOT NULL REFERENCES colleges(id) ON DELETE SET NULL DEFAULT 1,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    attendance_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (status IN ('Present','Absent','On Leave','Half Day','Late')),
    check_in_time TIME,
    check_out_time TIME,
    is_late BOOLEAN NOT NULL DEFAULT FALSE,
    remarks TEXT,
    marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(faculty_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_fa_date ON faculty_attendance(attendance_date DESC, status);

-- 9. Configurable Faculty Leave Types & Leave Requests
CREATE TABLE IF NOT EXISTS faculty_leave_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    max_days_per_year INT NOT NULL DEFAULT 12,
    requires_document BOOLEAN NOT NULL DEFAULT FALSE,
    is_paid BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO faculty_leave_types (code, name, max_days_per_year, requires_document, is_paid) VALUES
('CL', 'Casual Leave', 12, FALSE, TRUE),
('SL', 'Sick / Medical Leave', 10, TRUE, TRUE),
('EL', 'Earned / Academic Leave', 15, FALSE, TRUE),
('DL', 'Duty / Exam Valuation Leave', 15, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS faculty_leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    leave_type_id UUID REFERENCES faculty_leave_types(id) ON DELETE SET NULL,
    leave_type_code VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days NUMERIC(4,1) NOT NULL CHECK (total_days > 0),
    reason TEXT NOT NULL,
    supporting_doc_url TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_remarks TEXT,
    timetable_conflict_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_flr_fac_dates ON faculty_leave_requests(faculty_id, start_date, end_date, status);

-- 10. Faculty Performance Reviews (Confidential to Authorized Admin + Self Summary)
CREATE TABLE IF NOT EXISTS faculty_performance_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    review_period VARCHAR(100) NOT NULL,
    review_date DATE NOT NULL DEFAULT CURRENT_DATE,
    reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    indicators JSONB DEFAULT '{}'::jsonb,
    remarks TEXT NOT NULL,
    recommendations TEXT,
    review_status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED',
    is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. Salary Integration Structure (Payouts route cleanly through canonical college_expenses)
CREATE TABLE IF NOT EXISTS faculty_salary_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID UNIQUE NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    pay_grade VARCHAR(80) DEFAULT 'Lecturer Grade I',
    basic_pay NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (basic_pay >= 0),
    allowances NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
    deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
    bank_account_masked VARCHAR(60),
    pan_masked VARCHAR(30),
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE college_expenses
    ADD COLUMN IF NOT EXISTS faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS pay_month VARCHAR(20),
    ADD COLUMN IF NOT EXISTS salary_status VARCHAR(30) DEFAULT 'PAID';

CREATE INDEX IF NOT EXISTS idx_ce_faculty ON college_expenses(faculty_id, expense_date DESC) WHERE faculty_id IS NOT NULL;

-- 12. Faculty Custom Fields
CREATE TABLE IF NOT EXISTS faculty_custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT NOT NULL REFERENCES colleges(id) ON DELETE CASCADE DEFAULT 1,
    field_key VARCHAR(100) UNIQUE NOT NULL,
    field_label VARCHAR(150) NOT NULL,
    description TEXT,
    field_type VARCHAR(30) NOT NULL DEFAULT 'text',
    options_json JSONB DEFAULT '[]'::jsonb,
    validation_rules JSONB DEFAULT '{}'::jsonb,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS faculty_custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES faculty_custom_fields(id) ON DELETE CASCADE,
    value_json JSONB,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(faculty_id, field_id)
);

-- 13. Faculty Audit Activity Logs & Settings
CREATE TABLE IF NOT EXISTS faculty_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(50),
    action VARCHAR(80) NOT NULL,
    previous_value JSONB,
    new_value JSONB,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fal_faculty ON faculty_activity_logs(faculty_id, created_at DESC);

CREATE TABLE IF NOT EXISTS faculty_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id INT UNIQUE NOT NULL REFERENCES colleges(id) ON DELETE CASCADE DEFAULT 1,
    employment_types JSONB DEFAULT '["Permanent","Contract","Visiting Faculty","Part-Time","Temporary"]'::jsonb,
    default_max_weekly_periods INT NOT NULL DEFAULT 24,
    default_max_daily_periods INT NOT NULL DEFAULT 6,
    allow_faculty_self_profile_edit BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO faculty_settings (institution_id) VALUES (1) ON CONFLICT (institution_id) DO NOTHING;

-- 14. Trigger hookups
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'touch_updated_at') THEN
    DROP TRIGGER IF EXISTS trg_fba_upd ON faculty_branch_assignments;
    CREATE TRIGGER trg_fba_upd BEFORE UPDATE ON faculty_branch_assignments FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_fa_upd ON faculty_attendance;
    CREATE TRIGGER trg_fa_upd BEFORE UPDATE ON faculty_attendance FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_flr_upd ON faculty_leave_requests;
    CREATE TRIGGER trg_flr_upd BEFORE UPDATE ON faculty_leave_requests FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_fpr_upd ON faculty_performance_reviews;
    CREATE TRIGGER trg_fpr_upd BEFORE UPDATE ON faculty_performance_reviews FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

    DROP TRIGGER IF EXISTS trg_fsp_upd ON faculty_salary_profiles;
    CREATE TRIGGER trg_fsp_upd BEFORE UPDATE ON faculty_salary_profiles FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
  END IF;
END $$;
