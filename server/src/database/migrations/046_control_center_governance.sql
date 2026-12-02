-- =====================================================================
-- Migration 046: College Administration Control Center & Governance Schema
-- Adds genuine Control Center metadata, user widget preferences, KPI catalog,
-- rule-driven alert workflows, saved executive report history, and
-- analytical composite indexes over canonical ERP tables (zero duplicate transactions).
-- =====================================================================

-- 1. Dashboard Configurations (Role-based default widget layouts & permitted metrics)
CREATE TABLE IF NOT EXISTS dashboard_configurations (
    id SERIAL PRIMARY KEY,
    dashboard_key VARCHAR(60) UNIQUE NOT NULL, -- 'chairman', 'principal', 'accountant', 'academic_coordinator', 'department_head', 'hr_admin', 'admission_staff', 'librarian', 'inventory_admin', 'transport_admin', 'faculty'
    title VARCHAR(150) NOT NULL,
    description TEXT,
    allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['chairman','super_admin'],
    default_widgets JSONB NOT NULL DEFAULT '[]'::jsonb,
    default_date_preset VARCHAR(40) DEFAULT 'current_academic_year',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. User Dashboard Widget & Filter Preferences
CREATE TABLE IF NOT EXISTS dashboard_widget_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    dashboard_key VARCHAR(60) NOT NULL,
    widgets_layout JSONB NOT NULL DEFAULT '[]'::jsonb,
    saved_filters JSONB NOT NULL DEFAULT '{}'::jsonb,
    default_date_preset VARCHAR(40) DEFAULT 'current_academic_year',
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, dashboard_key)
);

-- 3. Reusable KPI Definition Registry (Single Source of Truth metadata)
CREATE TABLE IF NOT EXISTS dashboard_kpi_definitions (
    kpi_key VARCHAR(80) PRIMARY KEY,
    metric_name VARCHAR(150) NOT NULL,
    business_definition TEXT NOT NULL,
    source_module VARCHAR(80) NOT NULL,
    source_fields VARCHAR(255) NOT NULL,
    calculation_method TEXT NOT NULL,
    display_format VARCHAR(30) NOT NULL DEFAULT 'number', -- 'number', 'currency', 'percentage'
    allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['chairman','super_admin'],
    refresh_strategy VARCHAR(40) DEFAULT 'live_query_with_60s_cache',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Centralized Institutional Alerts & Exception Management
CREATE TABLE IF NOT EXISTS dashboard_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_key VARCHAR(150) UNIQUE NOT NULL, -- Deterministic key prevents duplicate spam for same rule+record
    category VARCHAR(40) NOT NULL CHECK (category IN ('academic', 'financial', 'administration', 'infrastructure')),
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'high', 'critical')),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    source_module VARCHAR(80) NOT NULL,
    related_entity_type VARCHAR(80),
    related_entity_id VARCHAR(120),
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    assigned_role VARCHAR(60) NOT NULL DEFAULT 'principal',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'acknowledged', 'assigned', 'in_progress', 'resolved', 'dismissed')),
    recommended_action TEXT,
    drilldown_path VARCHAR(255),
    acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
    acknowledged_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    resolution_note TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_da_status_cat ON dashboard_alerts(status, category, severity);
CREATE INDEX IF NOT EXISTS idx_da_role ON dashboard_alerts(assigned_role, status);

CREATE TABLE IF NOT EXISTS dashboard_alert_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_id UUID NOT NULL REFERENCES dashboard_alerts(id) ON DELETE CASCADE,
    from_status VARCHAR(30),
    to_status VARCHAR(30) NOT NULL,
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(200),
    actor_role VARCHAR(60),
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. Executive Saved Reports & Execution History
CREATE TABLE IF NOT EXISTS dashboard_saved_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    category VARCHAR(60) NOT NULL,
    filters_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_by_role VARCHAR(60) NOT NULL,
    is_shared BOOLEAN NOT NULL DEFAULT FALSE,
    schedule_cron VARCHAR(60),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dashboard_report_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    saved_report_id UUID REFERENCES dashboard_saved_reports(id) ON DELETE SET NULL,
    report_category VARCHAR(60) NOT NULL,
    export_format VARCHAR(20) NOT NULL DEFAULT 'json', -- 'json', 'csv', 'pdf_print'
    filters_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    row_count INT NOT NULL DEFAULT 0,
    generated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    generated_by_name VARCHAR(200),
    generated_by_role VARCHAR(60),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_drr_created ON dashboard_report_runs(created_at DESC);

-- 6. Composite Analytical Indexes over existing canonical tables (Safe IF NOT EXISTS)
CREATE INDEX IF NOT EXISTS idx_payments_status_tx_date ON payments(status, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_exp_req_date_status ON expense_requests(expense_date DESC, approval_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_stu_enroll_ay_branch_yr ON student_enrollments(academic_year_id, branch_id, year_id, status);
CREATE INDEX IF NOT EXISTS idx_att_rec_session_status ON attendance_records(session_id, status);
CREATE INDEX IF NOT EXISTS idx_att_sess_date ON attendance_sessions(session_date DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_created_module ON admin_audit_logs(created_at DESC, entity_type);

-- =====================================================================
-- SEED KPI DEFINITIONS CATALOG & ROLE CONFIGURATIONS
-- =====================================================================

INSERT INTO dashboard_kpi_definitions (kpi_key, metric_name, business_definition, source_module, source_fields, calculation_method, display_format, allowed_roles)
VALUES
('active_students', 'Active Students', 'Distinct non-deleted active students enrolled in the selected academic year or active roster.', 'Student Management', 'student_profiles.status, student_profiles.is_deleted, student_enrollments.academic_year_id', 'COUNT(DISTINCT sp.id) WHERE is_deleted = FALSE AND status = ''Active''', 'number', ARRAY['chairman','super_admin','principal','admission_staff','accountant']),
('student_attendance_pct', 'Student Attendance %', 'Percentage of recorded daily student attendance slots marked present, late, or on_duty.', 'Attendance Management', 'attendance_records.status, attendance_sessions.session_date', 'ROUND((COUNT(*) FILTER (WHERE ar.status IN (''present'',''late'',''on_duty'',''excused'')) / NULLIF(COUNT(*),0)) * 100, 1)', 'percentage', ARRAY['chairman','super_admin','principal','department_head','faculty']),
('faculty_attendance_pct', 'Faculty Attendance %', 'Percentage of faculty attendance sessions marked present, late, or on_duty.', 'Faculty & Attendance', 'faculty_attendance.status, faculty_attendance.attendance_date', 'ROUND((COUNT(*) FILTER (WHERE status IN (''present'',''late'',''on_duty'')) / NULLIF(COUNT(*),0)) * 100, 1)', 'percentage', ARRAY['chairman','super_admin','principal','hr_admin','department_head']),
('fee_collection', 'Verified Fee Collection', 'Sum of completed/verified fee payments within the selected reporting window (excluding pending/failed/refunded).', 'Fee Management', 'payments.amount, payments.status, payments.transaction_date', 'COALESCE(SUM(amount), 0) WHERE status IN (''success'',''completed'',''paid'',''verified'')', 'currency', ARRAY['chairman','super_admin','accountant','principal']),
('outstanding_fees', 'Outstanding Fee Balance', 'Total unpaid balance due across active student fee accounts after concessions.', 'Fee Management', 'student_fee_accounts.balance_due, student_fee_accounts.net_payable', 'COALESCE(SUM(balance_due), 0)', 'currency', ARRAY['chairman','super_admin','accountant','principal']),
('concessions_approved', 'Concessions & Scholarships', 'Total approved fee concessions granted to students.', 'Fee Management', 'student_fee_accounts.concession_amount', 'COALESCE(SUM(concession_amount), 0)', 'currency', ARRAY['chairman','super_admin','accountant','principal']),
('college_expenses', 'Approved & Paid Expenses', 'Total non-cancelled approved or disbursed institutional expenditure from canonical expense requests.', 'Expense Management', 'expense_requests.paid_amount, expense_requests.approved_amount, expense_requests.approval_status, expense_requests.expense_date', 'COALESCE(SUM(COALESCE(approved_amount, estimated_amount)), 0) WHERE approval_status = ''approved''', 'currency', ARRAY['chairman','super_admin','accountant']),
('budget_utilization_pct', 'Budget Utilization %', 'Share of total allocated expense budgets consumed by approved/paid expenses.', 'Expense Budgets', 'expense_budgets.allocated_amount, expense_requests.approved_amount', 'ROUND((SUM(expense_spent) / NULLIF(SUM(allocated_amount),0)) * 100, 1)', 'percentage', ARRAY['chairman','super_admin','accountant']),
('active_faculty', 'Active Faculty Strength', 'Active non-deleted teaching faculty members.', 'Faculty Management', 'faculty_profiles.is_active, faculty_profiles.is_deleted', 'COUNT(*) WHERE is_deleted = FALSE AND is_active = TRUE', 'number', ARRAY['chairman','super_admin','principal','hr_admin','department_head']),
('exam_pass_pct', 'Published Exam Pass Rate %', 'Percentage of published student exam result records passing configured cutoff criteria.', 'Examination Management', 'student_exam_results.result_status, student_exam_results.is_published', 'ROUND((COUNT(*) FILTER (WHERE UPPER(result_status) = ''PASS'') / NULLIF(COUNT(*),0)) * 100, 1) WHERE is_published = TRUE', 'percentage', ARRAY['chairman','super_admin','principal','department_head','faculty']),
('admission_conversion_pct', 'Admission Conversion Rate %', 'Percentage of submitted applications resulting in approved or enrolled admissions.', 'Admission Management', 'admission_applications.status', 'ROUND((COUNT(*) FILTER (WHERE status IN (''approved'',''enrolled'',''offered'')) / NULLIF(COUNT(*),0)) * 100, 1)', 'percentage', ARRAY['chairman','super_admin','principal','admission_staff'])
ON CONFLICT (kpi_key) DO NOTHING;

INSERT INTO dashboard_configurations (dashboard_key, title, description, allowed_roles, default_widgets)
VALUES
('chairman', 'Chairman Executive Control Center', 'Institution-wide strategic, academic, financial, HR, infrastructure, and governance oversight.', ARRAY['chairman','super_admin'], '["kpis","financial_position","enrollment_trends","attendance_summary","branch_performance","approvals_queue","alerts_feed","recent_audit"]'::jsonb),
('principal', 'Principal Operational Control Center', 'Daily campus attendance, faculty workload, exam schedules, discipline, leaves, and operational decisions.', ARRAY['chairman','super_admin','principal'], '["ops_kpis","today_attendance","branch_attendance","pending_leaves","exam_status","approvals_queue","alerts_feed"]'::jsonb),
('accountant', 'Accountant Financial Control Center', 'Daily/monthly fee collections by payment mode, outstanding balances, cash register, and approved expenses.', ARRAY['chairman','super_admin','accountant'], '["fin_kpis","collection_channels","pending_verifications","expense_queue","reconciliation_status","recent_transactions"]'::jsonb),
('academic_coordinator', 'Academic Coordinator Hub', 'Timetable completion, unscheduled subjects, faculty workload, attendance, and exam readiness.', ARRAY['chairman','super_admin','principal','admin_staff','department_head'], '["acad_kpis","timetable_coverage","workload_distribution","exam_schedule","alerts_feed"]'::jsonb),
('department_head', 'Department Head Dashboard', 'Department-scoped student strength, faculty assignments, timetable, and subject performance.', ARRAY['chairman','super_admin','principal','department_head'], '["dept_kpis","dept_faculty","dept_subjects","dept_attendance","dept_events"]'::jsonb),
('hr_admin', 'HR Administrator Control Center', 'Workforce headcount, recruitment pipeline, onboarding, attendance, contract alerts, and exit clearance.', ARRAY['chairman','super_admin','hr_admin','principal'], '["hr_kpis","recruitment_pipeline","contracts_expiring","leave_requests","clearance_queue"]'::jsonb),
('admission_staff', 'Admission Administrator Hub', 'Active campaigns, application funnel, document verification queue, and branch seat availability.', ARRAY['chairman','super_admin','principal','admission_staff'], '["adm_kpis","funnel_breakdown","branch_seats","pending_documents"]'::jsonb),
('librarian', 'Librarian Control Center', 'Catalogue titles, physical copies, issued/overdue books, reservations, fines, and reading room activity.', ARRAY['chairman','super_admin','principal','librarian','assistant_librarian'], '["lib_kpis","overdue_tracker","reservation_queue","fines_summary"]'::jsonb),
('inventory_admin', 'Inventory & Asset Control Center', 'Master asset register, low-stock alerts, purchase requests, warranty expiry, maintenance, and audits.', ARRAY['chairman','super_admin','principal','inventory_admin','lab_staff'], '["inv_kpis","low_stock","procurement_queue","maintenance_warranty"]'::jsonb),
('transport_admin', 'Transport Fleet Control Center', 'Active bus routes, vehicle compliance, driver roster, and student route allocations.', ARRAY['chairman','super_admin','principal','transport_admin'], '["trn_kpis","route_utilization","vehicle_compliance"]'::jsonb),
('faculty', 'Faculty Academic Control Hub', 'Assigned classes, timetable, daily attendance completion, homework/evaluations, and leave summary.', ARRAY['chairman','super_admin','principal','faculty','department_head'], '["fac_kpis","today_schedule","pending_evaluations","alerts_feed"]'::jsonb)
ON CONFLICT (dashboard_key) DO NOTHING;
