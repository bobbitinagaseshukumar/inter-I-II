-- =====================================================================
-- COLLEGE MANAGEMENT & STUDENT PORTAL - PRODUCTION POSTGRESQL SCHEMA
-- TARGET: SUPABASE POSTGRESQL
-- VERSION: 1.0.0
-- =====================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Function to automatically update timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- 1. IDENTITY, ROLES & SECURITY
-- =====================================================================

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_active BOOLEAN DEFAULT TRUE,
    is_email_verified BOOLEAN DEFAULT FALSE,
    avatar_url TEXT,
    last_login_at TIMESTAMPTZ,
    password_changed_at TIMESTAMPTZ,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(255) NOT NULL,
    user_agent TEXT,
    ip_address VARCHAR(45),
    expires_at TIMESTAMPTZ NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    ip_address VARCHAR(45),
    user_agent TEXT,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 2. COLLEGE SETTINGS & ACADEMIC STRUCTURE
-- =====================================================================

CREATE TABLE IF NOT EXISTS college_settings (
    id SERIAL PRIMARY KEY,
    college_name VARCHAR(255) NOT NULL DEFAULT 'Elite Junior & Degree College',
    tagline VARCHAR(255) DEFAULT 'Excellence in Intermediate & Higher Education',
    code VARCHAR(50) DEFAULT 'EJDC-001',
    logo_url TEXT,
    favicon_url TEXT,
    address TEXT,
    phone VARCHAR(50),
    email VARCHAR(255),
    website VARCHAR(255),
    principal_name VARCHAR(255),
    principal_message TEXT,
    principal_photo_url TEXT,
    academic_calendar_url TEXT,
    razorpay_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS academic_years (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE, -- e.g., '2025-2026', '2026-2027'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS years (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE, -- '1st Year', '2nd Year'
    year_number INT NOT NULL UNIQUE, -- 1, 2 (extensible to 3, 4)
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE, -- e.g., 'Sciences', 'Humanities', 'Commerce'
    code VARCHAR(20) UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS branches (
    id SERIAL PRIMARY KEY,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    code VARCHAR(20) NOT NULL UNIQUE, -- 'MPC', 'BiPC', 'MA', etc.
    name VARCHAR(100) NOT NULL, -- 'Mathematics, Physics, Chemistry'
    description TEXT,
    eligibility_criteria TEXT,
    seat_capacity INT DEFAULT 120,
    is_active BOOLEAN DEFAULT TRUE,
    is_deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sections (
    id SERIAL PRIMARY KEY,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    name VARCHAR(20) NOT NULL, -- 'A', 'B', 'C'
    max_capacity INT DEFAULT 60,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(branch_id, year_id, name)
);

CREATE TABLE IF NOT EXISTS classrooms (
    id SERIAL PRIMARY KEY,
    room_number VARCHAR(50) NOT NULL UNIQUE,
    building VARCHAR(100) DEFAULT 'Main Academic Block',
    floor VARCHAR(50) DEFAULT '1st Floor',
    capacity INT DEFAULT 60,
    facilities TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS labs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL, -- 'Physics Lab', 'Chemistry Lab', 'Botany Lab', 'Zoology Lab', 'Computer Lab'
    code VARCHAR(50) UNIQUE NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    capacity INT DEFAULT 40,
    location VARCHAR(100),
    description TEXT,
    equipment_details TEXT,
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subjects (
    id SERIAL PRIMARY KEY,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    is_practical BOOLEAN DEFAULT FALSE,
    lab_id INT REFERENCES labs(id) ON DELETE SET NULL,
    total_marks INT DEFAULT 100,
    passing_marks INT DEFAULT 35,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(branch_id, year_id, code)
);

-- =====================================================================
-- 3. PROFILES AND ACADEMIC MAPPINGS
-- =====================================================================

CREATE TABLE IF NOT EXISTS student_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admission_number VARCHAR(50) UNIQUE NOT NULL,
    roll_number VARCHAR(50) UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    gender VARCHAR(20),
    date_of_birth DATE NOT NULL,
    blood_group VARCHAR(10),
    aadhaar_number VARCHAR(20),
    nationality VARCHAR(50) DEFAULT 'Indian',
    religion VARCHAR(50),
    category VARCHAR(50), -- General, OBC, SC, ST, etc.
    primary_phone VARCHAR(20) NOT NULL,
    emergency_contact VARCHAR(20),
    present_address TEXT,
    permanent_address TEXT,
    previous_school VARCHAR(255),
    tenth_gpa_or_marks VARCHAR(50),
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'suspended', 'graduated', 'transferred'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parent_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    father_name VARCHAR(100),
    father_occupation VARCHAR(100),
    father_phone VARCHAR(20),
    mother_name VARCHAR(100),
    mother_occupation VARCHAR(100),
    mother_phone VARCHAR(20),
    guardian_name VARCHAR(100),
    guardian_relation VARCHAR(50),
    guardian_phone VARCHAR(20),
    annual_income NUMERIC(12, 2),
    address TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parent_student_links (
    id SERIAL PRIMARY KEY,
    parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    relationship_type VARCHAR(50) DEFAULT 'Parent', -- 'Father', 'Mother', 'Guardian'
    is_primary_contact BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS faculty_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    designation VARCHAR(100) DEFAULT 'Lecturer', -- Senior Lecturer, HOD, Assistant Professor
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    qualifications TEXT,
    specialization VARCHAR(255),
    years_of_experience NUMERIC(4, 1) DEFAULT 0,
    date_of_joining DATE,
    contact_phone VARCHAR(20) NOT NULL,
    bio TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lab_incharges (
    id SERIAL PRIMARY KEY,
    lab_id INT NOT NULL REFERENCES labs(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, faculty_id, academic_year_id)
);

CREATE TABLE IF NOT EXISTS admin_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    designation VARCHAR(100) NOT NULL,
    contact_phone VARCHAR(20),
    permissions_scope JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_enrollments (
    id SERIAL PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE RESTRICT,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
    enrollment_date DATE DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'enrolled', -- 'enrolled', 'promoted', 'detained', 'completed'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, academic_year_id)
);

CREATE TABLE IF NOT EXISTS faculty_assignments (
    id SERIAL PRIMARY KEY,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    is_class_teacher BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(faculty_id, academic_year_id, branch_id, year_id, section_id, subject_id)
);

-- =====================================================================
-- 4. ATTENDANCE SYSTEM
-- =====================================================================

CREATE TABLE IF NOT EXISTS attendance_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id INT NOT NULL REFERENCES academic_years(id),
    branch_id INT NOT NULL REFERENCES branches(id),
    year_id INT NOT NULL REFERENCES years(id),
    section_id INT NOT NULL REFERENCES sections(id),
    subject_id INT REFERENCES subjects(id) ON DELETE SET NULL,
    faculty_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    session_date DATE NOT NULL,
    session_period INT DEFAULT 1,
    session_type VARCHAR(50) DEFAULT 'regular', -- 'regular', 'practical', 'special'
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(branch_id, year_id, section_id, subject_id, session_date, session_period)
);

CREATE TABLE IF NOT EXISTS attendance_records (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'present', -- 'present', 'absent', 'late', 'excused'
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(session_id, student_id)
);

CREATE TABLE IF NOT EXISTS attendance_correction_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    proof_document_url TEXT,
    status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    reviewer_id UUID REFERENCES users(id),
    reviewer_remarks TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 5. EXAMINATIONS AND MARKS
-- =====================================================================

CREATE TABLE IF NOT EXISTS examinations (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL, -- 'Unit Test 1', 'Quarterly Exam', 'Half-Yearly Exam', 'Pre-Final Exam'
    exam_type VARCHAR(50) DEFAULT 'theory', -- 'theory', 'practical', 'assessment'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_published BOOLEAN DEFAULT FALSE,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS examination_subjects (
    id SERIAL PRIMARY KEY,
    examination_id INT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    exam_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    maximum_marks INT NOT NULL DEFAULT 100,
    passing_marks INT NOT NULL DEFAULT 35,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_id, subject_id)
);

CREATE TABLE IF NOT EXISTS marks (
    id BIGSERIAL PRIMARY KEY,
    examination_subject_id INT NOT NULL REFERENCES examination_subjects(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    marks_obtained NUMERIC(5, 2) NOT NULL,
    grade VARCHAR(10),
    is_absent BOOLEAN DEFAULT FALSE,
    remarks TEXT,
    entered_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(examination_subject_id, student_id)
);

-- =====================================================================
-- 6. FEES AND RAZORPAY PAYMENT SYSTEM
-- =====================================================================

CREATE TABLE IF NOT EXISTS fee_structures (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL, -- 'Tuition Fee 2025-26', 'Admission Fee'
    total_amount NUMERIC(10, 2) NOT NULL,
    description TEXT,
    installments_allowed INT DEFAULT 3,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, branch_id, year_id, name)
);

CREATE TABLE IF NOT EXISTS student_fee_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    fee_structure_id INT NOT NULL REFERENCES fee_structures(id) ON DELETE RESTRICT,
    total_fee NUMERIC(10, 2) NOT NULL,
    scholarship_discount NUMERIC(10, 2) DEFAULT 0.00,
    net_payable NUMERIC(10, 2) NOT NULL,
    total_paid NUMERIC(10, 2) DEFAULT 0.00,
    balance_due NUMERIC(10, 2) NOT NULL,
    status VARCHAR(30) DEFAULT 'unpaid', -- 'unpaid', 'partially_paid', 'paid'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, academic_year_id, fee_structure_id)
);

CREATE TABLE IF NOT EXISTS fee_installments (
    id SERIAL PRIMARY KEY,
    student_fee_account_id UUID NOT NULL REFERENCES student_fee_accounts(id) ON DELETE CASCADE,
    installment_number INT NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    due_date DATE NOT NULL,
    paid_amount NUMERIC(10, 2) DEFAULT 0.00,
    status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'paid', 'overdue'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    student_fee_account_id UUID REFERENCES student_fee_accounts(id) ON DELETE SET NULL,
    razorpay_order_id VARCHAR(100) UNIQUE NOT NULL,
    amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    receipt_number VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(30) DEFAULT 'created', -- 'created', 'attempted', 'paid', 'failed'
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_order_id UUID NOT NULL REFERENCES payment_orders(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
    student_fee_account_id UUID REFERENCES student_fee_accounts(id) ON DELETE RESTRICT,
    razorpay_payment_id VARCHAR(100) UNIQUE,
    razorpay_signature VARCHAR(255),
    payment_mode VARCHAR(50) DEFAULT 'online', -- 'online', 'cash', 'cheque', 'dd', 'upi'
    amount NUMERIC(10, 2) NOT NULL,
    transaction_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    receipt_url TEXT,
    status VARCHAR(30) DEFAULT 'success', -- 'success', 'refunded', 'failed'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL,
    raw_payload JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 7. ONLINE ADMISSIONS
-- =====================================================================

CREATE TABLE IF NOT EXISTS admission_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_number VARCHAR(50) UNIQUE NOT NULL,
    academic_year_id INT NOT NULL REFERENCES academic_years(id),
    target_year_id INT NOT NULL REFERENCES years(id),
    target_branch_id INT NOT NULL REFERENCES branches(id),
    applicant_name VARCHAR(150) NOT NULL,
    applicant_email VARCHAR(255) NOT NULL,
    applicant_phone VARCHAR(20) NOT NULL,
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20),
    father_name VARCHAR(100) NOT NULL,
    father_phone VARCHAR(20) NOT NULL,
    mother_name VARCHAR(100),
    tenth_school_name VARCHAR(255) NOT NULL,
    tenth_board VARCHAR(100) NOT NULL,
    tenth_hall_ticket_no VARCHAR(100),
    tenth_gpa_or_marks VARCHAR(50) NOT NULL,
    permanent_address TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'submitted', -- 'submitted', 'under_review', 'verified', 'approved', 'rejected', 'enrolled'
    review_notes TEXT,
    admission_fee_paid BOOLEAN DEFAULT FALSE,
    admission_fee_payment_id UUID REFERENCES payments(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admission_documents (
    id SERIAL PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES admission_applications(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL, -- 'photo', 'tenth_memo', 'transfer_certificate', 'caste_certificate', 'aadhaar_card'
    document_url TEXT NOT NULL,
    original_filename VARCHAR(255),
    file_size_kb INT,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 8. COMPLAINTS & GRIEVANCE REDRESSAL
-- =====================================================================

CREATE TABLE IF NOT EXISTS complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_ticket VARCHAR(50) UNIQUE NOT NULL,
    submitted_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL, -- 'Academic', 'Infrastructure', 'Harassment', 'Fee Related', 'Faculty', 'Other'
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    attachment_url TEXT,
    is_confidential BOOLEAN DEFAULT FALSE,
    status VARCHAR(30) DEFAULT 'open', -- 'open', 'in_progress', 'resolved', 'closed'
    assigned_to UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaint_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    attachment_url TEXT,
    is_internal_note BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 9. ANNOUNCEMENTS, EVENTS, DEVELOPMENTS & REVIEWS
-- =====================================================================

CREATE TABLE IF NOT EXISTS announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    audience VARCHAR(50) DEFAULT 'all', -- 'all', 'students', 'parents', 'faculty', 'branch'
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    year_id INT REFERENCES years(id) ON DELETE SET NULL,
    is_emergency BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    attachment_url TEXT,
    published_by UUID REFERENCES users(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) DEFAULT 'Academic', -- 'Sports', 'Cultural', 'Science Fair', 'Orientation'
    venue VARCHAR(255) DEFAULT 'College Auditorium',
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    image_url TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS college_developments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT,
    badge_tag VARCHAR(50) DEFAULT 'Infrastructure', -- 'Award', 'Lab Upgrade', 'Campus Expansion'
    published_date DATE DEFAULT CURRENT_DATE,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(100) NOT NULL,
    author_role VARCHAR(50) NOT NULL, -- 'Alumnus', 'Parent', 'Student'
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    is_approved BOOLEAN DEFAULT FALSE,
    approved_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 10. TIMETABLE, ACADEMIC WORKFLOW & ONLINE CLASSES
-- =====================================================================

CREATE TABLE IF NOT EXISTS timetable (
    id SERIAL PRIMARY KEY,
    academic_year_id INT NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(academic_year_id, branch_id, year_id, section_id)
);

CREATE TABLE IF NOT EXISTS timetable_entries (
    id SERIAL PRIMARY KEY,
    timetable_id INT NOT NULL REFERENCES timetable(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7), -- 1: Monday, 6: Saturday
    period_number INT NOT NULL CHECK (period_number BETWEEN 1 AND 10),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    classroom_id INT REFERENCES classrooms(id) ON DELETE SET NULL,
    lab_id INT REFERENCES labs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(timetable_id, day_of_week, period_number)
);

CREATE TABLE IF NOT EXISTS homework (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    due_date DATE NOT NULL,
    attachment_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS homework_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    submission_text TEXT,
    submission_file_url TEXT,
    submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    marks_awarded NUMERIC(5, 2),
    faculty_feedback TEXT,
    UNIQUE(homework_id, student_id)
);

CREATE TABLE IF NOT EXISTS classwork (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    class_date DATE NOT NULL DEFAULT CURRENT_DATE,
    topic VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    attachment_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS study_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    file_type VARCHAR(50) DEFAULT 'PDF', -- 'PDF', 'PPT', 'DOC', 'EXCEL', 'LINK'
    file_url TEXT NOT NULL,
    download_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS online_classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    faculty_id UUID NOT NULL REFERENCES faculty_profiles(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    year_id INT NOT NULL REFERENCES years(id) ON DELETE CASCADE,
    section_id INT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    topic VARCHAR(200) NOT NULL,
    meeting_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    meeting_url TEXT NOT NULL,
    meeting_id VARCHAR(100),
    meeting_password VARCHAR(100),
    status VARCHAR(30) DEFAULT 'scheduled', -- 'scheduled', 'live', 'completed', 'cancelled'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) DEFAULT 'general', -- 'fee', 'attendance', 'exam', 'complaint'
    action_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================================
-- 11. INDEXES FOR HIGH-CONCURRENCY PERFORMANCE
-- =====================================================================

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_user_tokens_user ON user_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_user ON student_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_adm ON student_profiles(admission_number);
CREATE INDEX IF NOT EXISTS idx_student_profiles_roll ON student_profiles(roll_number);
CREATE INDEX IF NOT EXISTS idx_parent_links_parent ON parent_student_links(parent_id);
CREATE INDEX IF NOT EXISTS idx_parent_links_student ON parent_student_links(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_lookup ON student_enrollments(academic_year_id, branch_id, year_id, section_id);
CREATE INDEX IF NOT EXISTS idx_faculty_assignments_lookup ON faculty_assignments(faculty_id, academic_year_id, branch_id, section_id);
CREATE INDEX IF NOT EXISTS idx_attendance_session_date ON attendance_sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_session ON attendance_records(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);
CREATE INDEX IF NOT EXISTS idx_marks_exam_subject ON marks(examination_subject_id);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments(student_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_student ON payment_orders(student_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);

-- =====================================================================
-- 12. INITIAL SEED DATA
-- =====================================================================

-- Default Roles
INSERT INTO roles (name, display_name, description) VALUES
('super_admin', 'Super Admin', 'Full system infrastructure & developer controls'),
('principal', 'Principal', 'Chief Executive Academic Officer with centralized operational control'),
('admin_staff', 'Admin Staff', 'Admissions, student records, and general college administration'),
('faculty', 'Faculty Member', 'Academic assignments, daily attendance, marks, and homework'),
('student', 'Student', 'Personal academic portal, attendance, marks, and fee payment'),
('parent', 'Parent / Guardian', 'Monitor linked children progress, attendance, and fees'),
('accountant', 'College Accountant', 'Fee accounts, installment collection, and financial reconciliation'),
('admission_staff', 'Admission Desk', 'Document scrutiny, admission applications review')
ON CONFLICT (name) DO NOTHING;

-- Default Academic Years
INSERT INTO academic_years (name, start_date, end_date, is_current) VALUES
('2025-2026', '2025-06-01', '2026-05-31', FALSE),
('2026-2027', '2026-06-01', '2027-05-31', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Default Years
INSERT INTO years (name, year_number, description) VALUES
('1st Year', 1, 'First Year Intermediate / Junior College'),
('2nd Year', 2, 'Second Year Intermediate / Senior College')
ON CONFLICT (name) DO NOTHING;

-- Default Departments
INSERT INTO departments (name, code, description) VALUES
('Department of Sciences', 'SCI', 'Physics, Chemistry, Mathematics, Botany, Zoology'),
('Department of Humanities & Arts', 'HUM', 'History, Economics, Civics, Modern Arts')
ON CONFLICT (name) DO NOTHING;

-- Default Branches
INSERT INTO branches (department_id, code, name, description, seat_capacity) VALUES
(1, 'MPC', 'Mathematics, Physics, Chemistry', 'Premier engineering foundation and science stream', 120),
(1, 'BiPC', 'Biology, Physics, Chemistry', 'Premier medical and life sciences foundation stream', 120),
(2, 'MA', 'Modern Arts & Humanities', 'Foundational humanities, social sciences, and civil services track', 60)
ON CONFLICT (code) DO NOTHING;

-- Default College Settings
INSERT INTO college_settings (id, college_name, tagline, code, address, email, phone)
VALUES (
    1,
    'Savitribai Phule & Dr. B.R. Ambedkar Memorial Junior College',
    'Fostering Excellence, Equality & Scientific Temper in Intermediate Education',
    'SPAM-JC-2026',
    'College Road, Vidya Nagar, Academic District',
    'principal@collegeportal.edu',
    '+91 98765 43210'
)
ON CONFLICT (id) DO NOTHING;
