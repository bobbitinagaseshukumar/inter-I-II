-- ============================================================================
-- MIGRATION 062: HR & FACULTY MANAGEMENT ENTERPRISE ENHANCEMENTS
-- Idempotent, non-destructive upgrade to existing hr_settings & indexes.
-- Zero duplicate employee, faculty, attendance, or payroll records.
-- ============================================================================

-- 1. Extend canonical hr_settings with birthday visibility policy & probation default
ALTER TABLE hr_settings
  ADD COLUMN IF NOT EXISTS show_employee_birthdays BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS probation_months_default INT NOT NULL DEFAULT 6;

-- 2. Performance indexes for directory filters, payroll history & interview scheduling
CREATE INDEX IF NOT EXISTS idx_hr_emp_scope_status
  ON hr_employee_profiles (employee_scope, employment_status)
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_hr_emp_joining_date
  ON hr_employee_profiles (joining_date DESC)
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_hr_payroll_items_emp_status
  ON hr_payroll_items (employee_id, payment_status);

CREATE INDEX IF NOT EXISTS idx_hr_interviews_status_date
  ON hr_interviews (status, interview_date);
