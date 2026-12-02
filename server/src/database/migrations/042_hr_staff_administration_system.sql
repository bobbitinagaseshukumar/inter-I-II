-- =====================================================================
-- MIGRATION 042: COMPLETE HUMAN RESOURCES & STAFF ADMINISTRATION (PROMPT 22)
-- Extends canonical faculty_profiles, departments, users, roles,
-- faculty_attendance, faculty_leave_requests, faculty_salary_profiles,
-- expense_categories (SALARY), expense_requests, expense_payments,
-- college_expenses, complaints, notifications, inventory_asset_assignments
-- without duplicating any canonical master record.
-- =====================================================================

-- 1. Seed HR Roles cleanly (RBAC independent from job designations/categories)
INSERT INTO roles (name, display_name, description) VALUES
  ('hr_admin', 'HR Administrator', 'HR & Staff Administrator with lifecycle, recruitment, contract & payroll oversight'),
  ('recruitment_reviewer', 'Recruitment Reviewer', 'Authorized Interview Panel & Recruitment Screening Reviewer')
ON CONFLICT (name) DO NOTHING;

-- 2. Safely extend canonical departments (never duplicate departments)
ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(40),
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(150),
  ADD COLUMN IF NOT EXISTS head_employee_id UUID;

-- 3. Configurable Employee Categories (Never hardcoded; permissions remain RBAC-driven)
CREATE TABLE IF NOT EXISTS hr_employee_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  is_teaching BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO hr_employee_categories (code, name, description, is_teaching) VALUES
  ('TEACHING_FACULTY', 'Teaching Faculty', 'Lecturers, Professors & Teaching Academic Staff', TRUE),
  ('NON_TEACHING', 'Non-Teaching Staff', 'Academic Support & General Non-Teaching Staff', FALSE),
  ('ADMIN_STAFF', 'Administrative Staff', 'Office & Institutional Operations Administrators', FALSE),
  ('ACCOUNTS_STAFF', 'Accounts Staff', 'Accountants, Cashiers & Treasury Officers', FALSE),
  ('LIBRARY_STAFF', 'Library Staff', 'Chief Librarian & Assistant Librarians', FALSE),
  ('LAB_STAFF', 'Laboratory Staff', 'Laboratory Assistants & Technicians', FALSE),
  ('HOSTEL_STAFF', 'Hostel Staff', 'Wardens, Hostel Supervisors & Mess Staff', FALSE),
  ('TRANSPORT_STAFF', 'Transport Staff', 'Transport Officers, Drivers & Conductors', FALSE),
  ('SECURITY_STAFF', 'Security Staff', 'Campus & Hostel Security Guards', FALSE),
  ('MAINTENANCE_STAFF', 'Maintenance Staff', 'Electrical, Plumbing & Facilities Technicians', FALSE),
  ('MANAGEMENT', 'Management', 'Executive Management & Principal Leadership', FALSE)
ON CONFLICT (code) DO NOTHING;

-- 4. Designation Master
CREATE TABLE IF NOT EXISTS hr_designations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  category_id UUID REFERENCES hr_employee_categories(id) ON DELETE SET NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  grade_level VARCHAR(40) DEFAULT 'Level-1',
  reporting_designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  employment_eligibility VARCHAR(80) DEFAULT 'Permanent / Contract',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO hr_designations (code, name, grade_level) VALUES
  ('PRINCIPAL', 'Principal', 'EXEC-1'),
  ('VICE_PRINCIPAL', 'Vice Principal', 'EXEC-2'),
  ('HOD', 'Head of Department', 'ACAD-1'),
  ('SENIOR_LECTURER', 'Senior Lecturer', 'ACAD-2'),
  ('LECTURER', 'Lecturer', 'ACAD-3'),
  ('ASST_LECTURER', 'Assistant Lecturer', 'ACAD-4'),
  ('HR_MANAGER', 'HR Administrator', 'ADM-1'),
  ('ACCOUNTANT', 'Accountant', 'FIN-1'),
  ('CHIEF_LIBRARIAN', 'Chief Librarian', 'LIB-1'),
  ('LAB_ASSISTANT', 'Laboratory Assistant', 'LAB-1'),
  ('OFFICE_ASSISTANT', 'Office Assistant', 'ADM-3'),
  ('CHIEF_WARDEN', 'Chief Hostel Warden', 'HST-1'),
  ('WARDEN', 'Hostel Warden', 'HST-2'),
  ('TRANSPORT_MANAGER', 'Transport Administrator', 'TRN-1'),
  ('SECURITY_OFFICER', 'Security Personnel', 'SEC-1'),
  ('TECHNICIAN', 'Maintenance Technician', 'MNT-1')
ON CONFLICT (code) DO NOTHING;

-- 5. Canonical Unified Employee Profile (1:1 bridged with faculty_profiles & users — zero duplicate records)
CREATE TABLE IF NOT EXISTS hr_employee_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code VARCHAR(50) UNIQUE NOT NULL,
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  faculty_id UUID UNIQUE REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  employee_scope VARCHAR(30) NOT NULL DEFAULT 'non_teaching'
    CHECK (employee_scope IN ('teaching','non_teaching','administrative','management')),
  category_id UUID REFERENCES hr_employee_categories(id) ON DELETE SET NULL,
  designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  designation_title VARCHAR(120) DEFAULT 'Staff',
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  reporting_manager_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  full_name VARCHAR(180) NOT NULL,
  photo_url TEXT,
  date_of_birth DATE,
  gender VARCHAR(30),
  blood_group VARCHAR(15),
  contact_phone VARCHAR(30) NOT NULL,
  official_email VARCHAR(200),
  personal_email VARCHAR(200),
  residential_address TEXT,
  emergency_contact VARCHAR(120),
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  employment_type VARCHAR(50) NOT NULL DEFAULT 'Permanent',
  employment_status VARCHAR(40) NOT NULL DEFAULT 'Active'
    CHECK (employment_status IN ('Applicant','Selected','Onboarding','Probation','Active','On Leave','Suspended','Resigned','Retired','Terminated','Inactive')),
  work_location VARCHAR(150),
  contract_type VARCHAR(60) DEFAULT 'Permanent Service',
  retirement_eligible_date DATE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_hr_emp_official_email
  ON hr_employee_profiles(LOWER(TRIM(official_email)))
  WHERE official_email IS NOT NULL AND is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_hr_emp_dept_branch ON hr_employee_profiles(department_id, branch_id, employment_status);

-- Link existing canonical faculty_profiles cleanly without creating duplicates
INSERT INTO hr_employee_profiles (
  employee_code, user_id, faculty_id, employee_scope, category_id, designation_title,
  department_id, full_name, contact_phone, official_email, personal_email, residential_address,
  emergency_contact, joining_date, employment_type, employment_status, created_by
)
SELECT
  fp.employee_code, fp.user_id, fp.id, 'teaching',
  (SELECT id FROM hr_employee_categories WHERE code = 'TEACHING_FACULTY' LIMIT 1),
  COALESCE(fp.designation, 'Lecturer'),
  fp.department_id, COALESCE(NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)), ''), fp.employee_code),
  fp.contact_phone, COALESCE(fp.official_email, u.email), fp.personal_email,
  fp.present_address, fp.emergency_contact, COALESCE(fp.date_of_joining, CURRENT_DATE),
  COALESCE(fp.employment_type, 'Permanent'),
  CASE WHEN COALESCE(fp.employment_status, 'Active') IN ('Applicant','Selected','Onboarding','Probation','Active','On Leave','Suspended','Resigned','Retired','Terminated','Inactive')
       THEN fp.employment_status ELSE 'Active' END,
  fp.created_by
FROM faculty_profiles fp
LEFT JOIN users u ON u.id = fp.user_id
WHERE fp.is_deleted = FALSE
ON CONFLICT (employee_code) DO NOTHING;

-- 6. Branch & Department Effective-Dated Assignment History (Never overwrite prior records)
CREATE TABLE IF NOT EXISTS hr_department_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  department_id INT NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  reporting_manager_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  assignment_reason TEXT,
  approval_status VARCHAR(30) NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_branch_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  branch_id INT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  reporting_manager_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  assignment_reason TEXT,
  approval_status VARCHAR(30) NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. Qualifications, Experience, Documents & Verifications
CREATE TABLE IF NOT EXISTS hr_qualifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  qualification_level VARCHAR(80) NOT NULL,
  degree_title VARCHAR(150) NOT NULL,
  institution VARCHAR(250) NOT NULL,
  specialization VARCHAR(150),
  completion_year INT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_experience_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  employer_name VARCHAR(200) NOT NULL,
  role_title VARCHAR(120) NOT NULL,
  experience_type VARCHAR(40) NOT NULL DEFAULT 'teaching' CHECK (experience_type IN ('teaching','non_teaching','industry','administrative')),
  from_date DATE,
  to_date DATE,
  years_duration NUMERIC(4,1) DEFAULT 0,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  document_category VARCHAR(60) NOT NULL,
  document_title VARCHAR(200) NOT NULL,
  file_metadata_id UUID REFERENCES file_metadata(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  issue_date DATE,
  expiry_date DATE,
  version_number INT NOT NULL DEFAULT 1,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'submitted'
    CHECK (verification_status IN ('not_submitted','submitted','under_verification','verified','rejected','resubmission_required')),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_document_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES hr_employee_documents(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  decision VARCHAR(30) NOT NULL CHECK (decision IN ('under_verification','verified','rejected','resubmission_required')),
  reason TEXT,
  notes TEXT,
  verified_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_profile_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  field_group VARCHAR(60) NOT NULL,
  proposed_changes_json JSONB NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  review_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_employee_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  previous_status VARCHAR(40),
  new_status VARCHAR(40) NOT NULL,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  supporting_doc_id UUID REFERENCES hr_employee_documents(id) ON DELETE SET NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. Recruitment -> Vacancies -> Applications -> Shortlisting -> Interviews -> Selection -> Onboarding -> Contracts
CREATE TABLE IF NOT EXISTS hr_recruitment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  category_id UUID REFERENCES hr_employee_categories(id) ON DELETE SET NULL,
  designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  position_title VARCHAR(160) NOT NULL,
  positions_requested INT NOT NULL DEFAULT 1 CHECK (positions_requested > 0),
  justification TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','principal_reviewed','approved','rejected')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_job_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vacancy_code VARCHAR(50) UNIQUE NOT NULL,
  recruitment_request_id UUID REFERENCES hr_recruitment_requests(id) ON DELETE SET NULL,
  title VARCHAR(180) NOT NULL,
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  category_id UUID REFERENCES hr_employee_categories(id) ON DELETE SET NULL,
  positions_count INT NOT NULL DEFAULT 1,
  employment_type VARCHAR(50) NOT NULL DEFAULT 'Permanent',
  required_qualification TEXT,
  required_experience VARCHAR(100),
  skills_text TEXT,
  salary_range_visible BOOLEAN NOT NULL DEFAULT FALSE,
  salary_range_text VARCHAR(120),
  job_description TEXT,
  application_deadline DATE,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unpublished','closed')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_number VARCHAR(50) UNIQUE NOT NULL,
  vacancy_id UUID NOT NULL REFERENCES hr_job_vacancies(id) ON DELETE CASCADE,
  candidate_name VARCHAR(160) NOT NULL,
  contact_phone VARCHAR(30) NOT NULL,
  email VARCHAR(200) NOT NULL,
  qualification VARCHAR(200) NOT NULL,
  experience_years NUMERIC(4,1) DEFAULT 0,
  resume_path TEXT,
  supporting_docs_json JSONB DEFAULT '[]'::jsonb,
  screening_notes TEXT,
  rejection_reason TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'applied'
    CHECK (status IN ('applied','under_review','docs_requested','shortlisted','interview_scheduled','selected','rejected','onboarded')),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_hr_job_app_vacancy_email
  ON hr_job_applications(vacancy_id, LOWER(TRIM(email)));

CREATE TABLE IF NOT EXISTS hr_interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES hr_job_applications(id) ON DELETE CASCADE,
  round_number INT NOT NULL DEFAULT 1,
  interview_date DATE NOT NULL,
  interview_time VARCHAR(30) NOT NULL,
  interview_mode VARCHAR(30) NOT NULL DEFAULT 'in_person' CHECK (interview_mode IN ('in_person','online','panel','demo_lecture')),
  panel_members TEXT NOT NULL,
  location_or_link TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','rescheduled','cancelled')),
  scheduled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_interview_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES hr_interviews(id) ON DELETE CASCADE,
  interviewer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evaluation_criteria_json JSONB DEFAULT '{}'::jsonb,
  rating NUMERIC(3,1) CHECK (rating BETWEEN 1 AND 10),
  recommendation VARCHAR(30) NOT NULL CHECK (recommendation IN ('strong_hire','hire','hold','reject')),
  internal_notes TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_selection_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE NOT NULL REFERENCES hr_job_applications(id) ON DELETE CASCADE,
  designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  designation_title VARCHAR(120),
  department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  employment_type VARCHAR(50) NOT NULL DEFAULT 'Permanent',
  proposed_salary_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reporting_manager_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  appointment_terms TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','principal_reviewed','approved','rejected')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_employee_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_onboarding_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID UNIQUE NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  selection_approval_id UUID REFERENCES hr_selection_approvals(id) ON DELETE SET NULL,
  appointment_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  documents_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  documents_verified BOOLEAN NOT NULL DEFAULT FALSE,
  terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  department_assigned BOOLEAN NOT NULL DEFAULT FALSE,
  employee_id_generated BOOLEAN NOT NULL DEFAULT TRUE,
  login_access_activated BOOLEAN NOT NULL DEFAULT FALSE,
  asset_assignment_completed BOOLEAN NOT NULL DEFAULT FALSE,
  orientation_completed BOOLEAN NOT NULL DEFAULT FALSE,
  probation_end_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','ready_for_login','completed')),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_employment_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_number VARCHAR(60) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  contract_type VARCHAR(60) NOT NULL,
  version_number INT NOT NULL DEFAULT 1,
  start_date DATE NOT NULL,
  end_date DATE,
  probation_months INT DEFAULT 6,
  renewal_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  salary_reference VARCHAR(120),
  document_id UUID REFERENCES hr_employee_documents(id) ON DELETE SET NULL,
  approval_status VARCHAR(30) NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('draft','pending','approved','rejected')),
  signed_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','renewed','amended','expired','terminated')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. Transfers & Promotions
CREATE TABLE IF NOT EXISTS hr_transfer_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  from_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  to_department_id INT REFERENCES departments(id) ON DELETE SET NULL,
  from_branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  to_branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
  to_work_location VARCHAR(150),
  to_reporting_manager_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_promotion_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  from_designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  to_designation_id UUID REFERENCES hr_designations(id) ON DELETE SET NULL,
  from_designation_title VARCHAR(120),
  to_designation_title VARCHAR(120) NOT NULL,
  from_grade VARCHAR(40),
  to_grade VARCHAR(40),
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  trigger_salary_revision BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. Effective-Dated Confidential Salary Structure Versions, Revisions & Payroll Batches
CREATE TABLE IF NOT EXISTS hr_salary_structure_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  version_number INT NOT NULL DEFAULT 1,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  salary_grade VARCHAR(80) DEFAULT 'Standard Grade',
  basic_pay NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (basic_pay >= 0),
  hra NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (hra >= 0),
  da NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (da >= 0),
  ta NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (ta >= 0),
  special_allowance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (special_allowance >= 0),
  pf_deduction NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (pf_deduction >= 0),
  professional_tax NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (professional_tax >= 0),
  other_deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  gross_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  approval_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','rejected')),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(employee_id, version_number)
);

CREATE TABLE IF NOT EXISTS hr_salary_revision_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  previous_version_id UUID REFERENCES hr_salary_structure_versions(id) ON DELETE SET NULL,
  approved_version_id UUID REFERENCES hr_salary_structure_versions(id) ON DELETE SET NULL,
  revision_type VARCHAR(40) NOT NULL CHECK (revision_type IN ('annual','promotion','performance','contract_renewal','special')),
  proposed_basic NUMERIC(12,2) NOT NULL,
  proposed_hra NUMERIC(12,2) DEFAULT 0,
  proposed_da NUMERIC(12,2) DEFAULT 0,
  proposed_ta NUMERIC(12,2) DEFAULT 0,
  proposed_special NUMERIC(12,2) DEFAULT 0,
  proposed_pf NUMERIC(12,2) DEFAULT 0,
  proposed_pt NUMERIC(12,2) DEFAULT 0,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_month VARCHAR(20) NOT NULL UNIQUE,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  title VARCHAR(150) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','reviewed','approved','paid','cancelled')),
  total_employees INT NOT NULL DEFAULT 0,
  total_gross NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_deductions NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_net NUMERIC(14,2) NOT NULL DEFAULT 0,
  expense_request_id UUID REFERENCES expense_requests(id) ON DELETE SET NULL,
  prepared_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  paid_by UUID REFERENCES users(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_payroll_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id UUID NOT NULL REFERENCES hr_payroll_runs(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  salary_version_id UUID REFERENCES hr_salary_structure_versions(id) ON DELETE SET NULL,
  working_days NUMERIC(5,1) NOT NULL DEFAULT 26,
  present_days NUMERIC(5,1) NOT NULL DEFAULT 26,
  paid_leave_days NUMERIC(5,1) NOT NULL DEFAULT 0,
  unpaid_leave_days NUMERIC(5,1) NOT NULL DEFAULT 0,
  overtime_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  deductions_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_payable NUMERIC(12,2) NOT NULL DEFAULT 0,
  payslip_number VARCHAR(60) UNIQUE NOT NULL,
  payment_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','approved','paid')),
  college_expense_id UUID REFERENCES college_expenses(id) ON DELETE SET NULL,
  expense_payment_id UUID REFERENCES expense_payments(id) ON DELETE SET NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(payroll_run_id, employee_id)
);

-- 11. Performance, Training, Grievances, Discipline, Benefits, Resignation, Retirement, Termination & Exit Clearance
CREATE TABLE IF NOT EXISTS hr_performance_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
  review_period VARCHAR(80) NOT NULL,
  evaluator_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  self_assessment_notes TEXT,
  category_scores_json JSONB DEFAULT '{}'::jsonb,
  overall_rating NUMERIC(4,2),
  rating_label VARCHAR(60),
  evaluator_comments TEXT,
  confidential_mgmt_notes TEXT,
  hod_recommendation TEXT,
  final_status VARCHAR(30) NOT NULL DEFAULT 'draft'
    CHECK (final_status IN ('draft','self_submitted','evaluated','hod_recommended','approved')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_training_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_code VARCHAR(50) UNIQUE NOT NULL,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'Faculty Development',
  provider VARCHAR(150) NOT NULL,
  training_date DATE NOT NULL DEFAULT CURRENT_DATE,
  duration_hours NUMERIC(5,1) NOT NULL DEFAULT 4,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','ongoing','completed','cancelled')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_training_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES hr_training_programs(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  attendance_status VARCHAR(30) DEFAULT 'registered',
  completion_status VARCHAR(30) DEFAULT 'enrolled',
  certificate_ref VARCHAR(150),
  feedback_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(program_id, employee_id)
);

CREATE TABLE IF NOT EXISTS hr_grievances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grievance_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  category VARCHAR(80) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  assigned_reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  investigation_notes TEXT,
  resolution_notes TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','under_investigation','resolved','closed')),
  is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
  complaint_id UUID REFERENCES complaints(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_disciplinary_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  case_type VARCHAR(80) NOT NULL,
  incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  evidence_notes TEXT,
  employee_response TEXT,
  decision TEXT,
  effective_date DATE,
  appeal_status VARCHAR(40) DEFAULT 'none',
  review_authority_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','decided','appealed','closed')),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_benefit_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  benefit_category VARCHAR(80) NOT NULL,
  plan_name VARCHAR(150) NOT NULL,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  employer_contribution NUMERIC(10,2) DEFAULT 0,
  employee_contribution NUMERIC(10,2) DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','ended')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_resignation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resignation_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  resignation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  proposed_last_working_date DATE NOT NULL,
  approved_last_working_date DATE,
  notice_period_days INT NOT NULL DEFAULT 30,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','manager_reviewed','hr_validated','principal_reviewed','approved','rejected','withdrawn')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_retirement_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  retirement_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  retirement_eligibility_date DATE,
  planned_retirement_date DATE NOT NULL,
  service_years NUMERIC(5,1) DEFAULT 0,
  settlement_status VARCHAR(30) DEFAULT 'pending' CHECK (settlement_status IN ('pending','in_progress','completed')),
  status VARCHAR(30) NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','confirmed','completed')),
  confirmed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_termination_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  termination_number VARCHAR(50) UNIQUE NOT NULL,
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  effective_date DATE NOT NULL,
  employee_response TEXT,
  policy_review_notes TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval','approved','rejected','executed')),
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hr_exit_clearance_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES hr_employee_profiles(id) ON DELETE CASCADE,
  exit_type VARCHAR(30) NOT NULL CHECK (exit_type IN ('resignation','retirement','termination')),
  exit_reference_id UUID,
  clearance_area VARCHAR(50) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','cleared','hold')),
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(employee_id, exit_reference_id, clearance_area)
);

CREATE TABLE IF NOT EXISTS hr_settings (
  id INT PRIMARY KEY DEFAULT 1,
  chairman_approval_salary_threshold NUMERIC(12,2) NOT NULL DEFAULT 50000,
  contract_expiry_alert_days INT NOT NULL DEFAULT 45,
  require_onboarding_before_login BOOLEAN NOT NULL DEFAULT TRUE,
  block_self_approval BOOLEAN NOT NULL DEFAULT TRUE,
  default_retirement_age INT NOT NULL DEFAULT 60,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO hr_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS hr_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(50),
  employee_id UUID REFERENCES hr_employee_profiles(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(100),
  details_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hr_act_logs ON hr_activity_logs(created_at DESC);
