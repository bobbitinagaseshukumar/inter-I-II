import { z } from 'zod';

const optUuid = z.string().uuid().optional().nullable();
const optInt = z.coerce.number().int().positive().optional().nullable();

export const hrCategorySchema = z.object({
  id: optUuid,
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  is_teaching: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export const hrDesignationSchema = z.object({
  id: optUuid,
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  category_id: optUuid,
  department_id: optInt,
  grade_level: z.string().trim().max(40).default('Level-1'),
  employment_eligibility: z.string().trim().max(80).default('Permanent / Contract'),
  is_active: z.boolean().default(true),
});

export const hrDeptExtendedSchema = z.object({
  id: optInt,
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  branch_id: optInt,
  contact_phone: z.string().trim().max(40).optional().nullable(),
  contact_email: z.string().trim().max(150).optional().nullable(),
  head_faculty_id: optUuid,
  head_employee_id: optUuid,
  is_active: z.boolean().default(true),
});

export const hrEmployeeCreateSchema = z.object({
  employee_code: z.string().trim().min(2).max(50).optional(),
  faculty_id: optUuid,
  user_id: optUuid,
  employee_scope: z.enum(['teaching', 'non_teaching', 'administrative', 'management']).default('non_teaching'),
  category_id: optUuid,
  designation_id: optUuid,
  designation_title: z.string().trim().max(120).optional().default('Staff'),
  department_id: optInt,
  branch_id: optInt,
  reporting_manager_id: optUuid,
  full_name: z.string().trim().min(2).max(180),
  photo_url: z.string().trim().max(500).optional().nullable(),
  date_of_birth: z.string().optional().nullable(),
  gender: z.string().trim().max(30).optional().nullable(),
  blood_group: z.string().trim().max(15).optional().nullable(),
  contact_phone: z.string().trim().min(6).max(30),
  official_email: z.string().trim().email(),
  personal_email: z.string().trim().email().optional().nullable().or(z.literal('')),
  residential_address: z.string().trim().max(500).optional().nullable(),
  emergency_contact: z.string().trim().max(120).optional().nullable(),
  joining_date: z.string().optional(),
  employment_type: z.enum(['Permanent', 'Contract', 'Temporary', 'Visiting Faculty', 'Part-time', 'Probationary']).default('Permanent'),
  employment_status: z.enum(['Applicant', 'Selected', 'Onboarding', 'Probation', 'Active', 'On Leave', 'Suspended', 'Resigned', 'Retired', 'Terminated', 'Inactive']).default('Active'),
  work_location: z.string().trim().max(150).optional().nullable(),
  contract_type: z.string().trim().max(60).optional().default('Permanent Service'),
  highest_qualification: z.string().trim().max(150).optional().nullable(),
  institution: z.string().trim().max(250).optional().nullable(),
  specialization: z.string().trim().max(150).optional().nullable(),
  completion_year: optInt,
});

export const hrAssignmentSchema = z.object({
  employee_id: z.string().uuid(),
  department_id: optInt,
  branch_id: optInt,
  is_primary: z.boolean().default(true),
  effective_date: z.string().optional(),
  reporting_manager_id: optUuid,
  assignment_reason: z.string().trim().min(2).max(500),
});

export const hrProfileChangeSchema = z.object({
  field_group: z.string().trim().min(2).max(60).default('personal'),
  proposed_changes_json: z.record(z.any()),
});

export const hrStatusChangeSchema = z.object({
  new_status: z.enum(['Applicant', 'Selected', 'Onboarding', 'Probation', 'Active', 'On Leave', 'Suspended', 'Resigned', 'Retired', 'Terminated', 'Inactive']),
  effective_date: z.string().optional(),
  reason: z.string().trim().min(3).max(500),
  supporting_doc_id: optUuid,
});

export const hrQualExpDocSchema = z.object({
  employee_id: z.string().uuid(),
  kind: z.enum(['qualification', 'experience', 'document']),
  payload: z.record(z.any()),
});

export const hrDocVerifySchema = z.object({
  decision: z.enum(['under_verification', 'verified', 'rejected', 'resubmission_required']),
  reason: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const hrAccountManageSchema = z.object({
  action: z.enum(['link_or_create', 'activate', 'suspend', 'reset_password', 'assign_role']),
  role_name: z.string().trim().max(50).optional(),
  password: z.string().min(8).max(100).optional(),
});

export const hrRecruitmentReqSchema = z.object({
  department_id: optInt,
  branch_id: optInt,
  category_id: optUuid,
  designation_id: optUuid,
  position_title: z.string().trim().min(2).max(160),
  positions_requested: z.coerce.number().int().positive().max(50).default(1),
  justification: z.string().trim().min(4).max(1000),
});

export const hrRecruitmentDecSchema = z.object({
  status: z.enum(['principal_reviewed', 'approved', 'rejected']),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const hrVacancySchema = z.object({
  id: optUuid,
  recruitment_request_id: optUuid,
  title: z.string().trim().min(2).max(180),
  department_id: optInt,
  designation_id: optUuid,
  category_id: optUuid,
  positions_count: z.coerce.number().int().positive().default(1),
  employment_type: z.string().trim().max(50).default('Permanent'),
  required_qualification: z.string().trim().max(500).optional().nullable(),
  required_experience: z.string().trim().max(100).optional().nullable(),
  skills_text: z.string().trim().max(500).optional().nullable(),
  salary_range_visible: z.boolean().default(false),
  salary_range_text: z.string().trim().max(120).optional().nullable(),
  job_description: z.string().trim().max(2000).optional().nullable(),
  application_deadline: z.string().optional().nullable(),
  is_public: z.boolean().default(false),
  status: z.enum(['draft', 'published', 'unpublished', 'closed']).default('draft'),
});

export const hrJobAppSchema = z.object({
  vacancy_id: z.string().uuid(),
  candidate_name: z.string().trim().min(2).max(160),
  contact_phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email(),
  qualification: z.string().trim().min(2).max(200),
  experience_years: z.coerce.number().min(0).max(60).default(0),
  resume_path: z.string().trim().max(500).optional().nullable(),
});

export const hrAppScreenSchema = z.object({
  status: z.enum(['under_review', 'docs_requested', 'shortlisted', 'rejected']),
  screening_notes: z.string().trim().max(1000).optional().nullable(),
  rejection_reason: z.string().trim().max(500).optional().nullable(),
});

export const hrInterviewSchema = z.object({
  application_id: z.string().uuid(),
  round_number: z.coerce.number().int().positive().default(1),
  interview_date: z.string(),
  interview_time: z.string().trim().min(2).max(30),
  interview_mode: z.enum(['in_person', 'online', 'panel', 'demo_lecture']).default('in_person'),
  panel_members: z.string().trim().min(2).max(300),
  location_or_link: z.string().trim().max(300).optional().nullable(),
});

export const hrInterviewFeedbackSchema = z.object({
  rating: z.coerce.number().min(1).max(10),
  recommendation: z.enum(['strong_hire', 'hire', 'hold', 'reject']),
  internal_notes: z.string().trim().min(2).max(1000),
  evaluation_criteria_json: z.record(z.any()).optional().default({}),
});

export const hrSelectionSchema = z.object({
  application_id: z.string().uuid(),
  designation_id: optUuid,
  designation_title: z.string().trim().min(2).max(120),
  department_id: optInt,
  branch_id: optInt,
  employment_type: z.string().trim().max(50).default('Permanent'),
  proposed_salary_amount: z.coerce.number().min(0).default(0),
  joining_date: z.string().optional(),
  reporting_manager_id: optUuid,
  appointment_terms: z.string().trim().max(1000).optional().nullable(),
});

export const hrOnboardingPatchSchema = z.object({
  appointment_accepted: z.boolean().optional(),
  documents_submitted: z.boolean().optional(),
  documents_verified: z.boolean().optional(),
  terms_accepted: z.boolean().optional(),
  department_assigned: z.boolean().optional(),
  login_access_activated: z.boolean().optional(),
  asset_assignment_completed: z.boolean().optional(),
  orientation_completed: z.boolean().optional(),
  probation_end_date: z.string().optional().nullable(),
});

export const hrContractSchema = z.object({
  employee_id: z.string().uuid(),
  contract_type: z.string().trim().min(2).max(60),
  start_date: z.string(),
  end_date: z.string().optional().nullable(),
  probation_months: z.coerce.number().int().min(0).max(36).default(6),
  renewal_eligible: z.boolean().default(true),
  salary_reference: z.string().trim().max(120).optional().nullable(),
  is_renewal: z.boolean().optional().default(false),
});

export const hrTransferSchema = z.object({
  employee_id: z.string().uuid(),
  to_department_id: optInt,
  to_branch_id: optInt,
  to_work_location: z.string().trim().max(150).optional().nullable(),
  to_reporting_manager_id: optUuid,
  effective_date: z.string().optional(),
  reason: z.string().trim().min(3).max(500),
});

export const hrPromotionSchema = z.object({
  employee_id: z.string().uuid(),
  to_designation_id: optUuid,
  to_designation_title: z.string().trim().min(2).max(120),
  to_grade: z.string().trim().max(40).optional().nullable(),
  effective_date: z.string().optional(),
  reason: z.string().trim().min(3).max(500),
  trigger_salary_revision: z.boolean().default(true),
});

export const hrSalaryVersionSchema = z.object({
  employee_id: z.string().uuid(),
  effective_from: z.string().optional(),
  salary_grade: z.string().trim().max(80).default('Standard Grade'),
  basic_pay: z.coerce.number().nonnegative(),
  hra: z.coerce.number().nonnegative().default(0),
  da: z.coerce.number().nonnegative().default(0),
  ta: z.coerce.number().nonnegative().default(0),
  special_allowance: z.coerce.number().nonnegative().default(0),
  pf_deduction: z.coerce.number().nonnegative().default(0),
  professional_tax: z.coerce.number().nonnegative().default(0),
  other_deductions: z.coerce.number().nonnegative().default(0),
});

export const hrSalaryRevisionSchema = z.object({
  employee_id: z.string().uuid(),
  revision_type: z.enum(['annual', 'promotion', 'performance', 'contract_renewal', 'special']),
  proposed_basic: z.coerce.number().nonnegative(),
  proposed_hra: z.coerce.number().nonnegative().default(0),
  proposed_da: z.coerce.number().nonnegative().default(0),
  proposed_ta: z.coerce.number().nonnegative().default(0),
  proposed_special: z.coerce.number().nonnegative().default(0),
  proposed_pf: z.coerce.number().nonnegative().default(0),
  proposed_pt: z.coerce.number().nonnegative().default(0),
  effective_date: z.string().optional(),
  reason: z.string().trim().min(3).max(500),
});

export const hrPayrollPrepareSchema = z.object({
  payroll_month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM format'),
  academic_year_id: optInt,
  title: z.string().trim().min(2).max(150).optional(),
  employee_ids: z.array(z.string().uuid()).optional(),
});

export const hrPayrollActionSchema = z.object({
  action: z.enum(['review', 'approve', 'pay']),
  payment_mode: z.enum(['bank_transfer', 'cash', 'upi', 'cheque', 'other']).optional().default('bank_transfer'),
  cash_register_id: optUuid,
  transaction_reference: z.string().trim().max(150).optional().nullable(),
});

export const hrPerformanceSchema = z.object({
  employee_id: z.string().uuid(),
  review_period: z.string().trim().min(2).max(80),
  academic_year_id: optInt,
  overall_rating: z.coerce.number().min(1).max(10).optional(),
  rating_label: z.string().trim().max(60).optional().nullable(),
  category_scores_json: z.record(z.any()).optional().default({}),
  evaluator_comments: z.string().trim().max(1000).optional().nullable(),
  confidential_mgmt_notes: z.string().trim().max(1000).optional().nullable(),
  hod_recommendation: z.string().trim().max(1000).optional().nullable(),
});

export const hrTrainingSchema = z.object({
  program_code: z.string().trim().max(50).optional(),
  title: z.string().trim().min(2).max(180),
  category: z.string().trim().max(80).default('Faculty Development'),
  provider: z.string().trim().min(2).max(150),
  training_date: z.string().optional(),
  duration_hours: z.coerce.number().positive().default(4),
  participant_employee_ids: z.array(z.string().uuid()).optional().default([]),
});

export const hrGrievanceSchema = z.object({
  category: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(4).max(2000),
});

export const hrDisciplineSchema = z.object({
  employee_id: z.string().uuid(),
  case_type: z.string().trim().min(2).max(80),
  incident_date: z.string().optional(),
  description: z.string().trim().min(4).max(2000),
  evidence_notes: z.string().trim().max(1000).optional().nullable(),
});

export const hrBenefitSchema = z.object({
  employee_id: z.string().uuid(),
  benefit_category: z.string().trim().min(2).max(80),
  plan_name: z.string().trim().min(2).max(150),
  employer_contribution: z.coerce.number().min(0).default(0),
  employee_contribution: z.coerce.number().min(0).default(0),
});

export const hrExitSchema = z.object({
  exit_type: z.enum(['resignation', 'retirement', 'termination']),
  employee_id: optUuid,
  effective_date: z.string(),
  notice_period_days: z.coerce.number().int().min(0).max(180).optional().default(30),
  reason: z.string().trim().min(3).max(1000),
});

export const hrExitDecisionSchema = z.object({
  exit_type: z.enum(['resignation', 'retirement', 'termination']),
  decision: z.string().trim().min(2).max(40),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const hrClearanceUpdateSchema = z.object({
  status: z.enum(['pending', 'cleared', 'hold']),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const hrSettingsSchema = z.object({
  chairman_approval_salary_threshold: z.coerce.number().min(0).optional(),
  contract_expiry_alert_days: z.coerce.number().int().min(1).max(180).optional(),
  require_onboarding_before_login: z.boolean().optional(),
  block_self_approval: z.boolean().optional(),
  default_retirement_age: z.coerce.number().int().min(50).max(75).optional(),
  show_employee_birthdays: z.boolean().optional(),
  probation_months_default: z.coerce.number().int().min(0).max(36).optional(),
});
