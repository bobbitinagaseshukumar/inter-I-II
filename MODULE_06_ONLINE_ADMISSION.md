# MODULE 06: ONLINE ADMISSION, APPLICATION, ENROLLMENT & STUDENT ONBOARDING SYSTEM
## Technical Documentation & Architecture Reference

### Overview
The **Online Admission, Application, Enrollment & Student Onboarding Management System** is an institutional enrollment engine governing the complete student matriculation lifecycle. It manages public admission campaign publishing, stream seat allocations (MPC, BiPC, MA, etc.), applicant registration, a multi-step application form wizard (Personal, Parent/Guardian, Previous Education, Preferences, Documents, Declarations), secure document uploads with MIME-type and size validation, document review and verification workspaces, an automated eligibility evaluation engine checking 10th matriculation cutoffs against stream criteria, optional interviews and entrance tests, merit ranking generation, admission offer letter issuance and candidate acceptance, and idempotent final student enrollment (generating official admission numbers, creating student profiles, linking parent accounts, and auto-provisioning fee accounts in the Fee Management module).

---

### 1. Database Architecture & Migrations

**Migration File**: `server/src/database/migrations/007_admission_management_schema.sql`

#### Core Tables & Schema Specifications:
1. **`admission_campaigns`**:
   - Master campaign metadata: `title`, `code`, `academic_year_id`, `description`, `start_date`, `end_date`, `extended_deadline`, `status` (`draft`, `scheduled`, `open`, `paused`, `closed`, `completed`, `archived`), `application_fee`, `admission_fee`, `selection_method` (`merit`, `entrance_test`, `interview`, `composite`), `requires_test`, `requires_interview`, `instructions`, and `is_published`.
2. **`admission_seat_allocations`**:
   - Stream capacities: `campaign_id`, `branch_id`, `year_id`, `total_seats`, `filled_seats`, `min_eligibility_percentage`, `is_active`.
3. **`admission_applications`** *(extended from 001)*:
   - Candidate records: `application_number` (`APP-YYYYMMDD-XXXX`), `campaign_id`, `first_preference_branch_id`, `second_preference_branch_id`, `third_preference_branch_id`, `applicant_name`, `applicant_email`, `applicant_phone`, `date_of_birth`, `gender`, `nationality`, `current_address`, `permanent_address`, `father_name`, `father_phone`, `mother_name`, `parent_email`, `tenth_school_name`, `tenth_board`, `tenth_hall_ticket_no`, `previous_percentage`, `hostel_required`, `transport_required`, `status` (`draft`, `submitted`, `under_review`, `offer_issued`, `offer_accepted`, `enrolled`, `rejected`), `eligibility_status` (`pending`, `eligible`, `ineligible`), `merit_rank`, `merit_score`, `enrolled_student_id`, `enrolled_admission_number`, `enrolled_at`.
4. **`admission_document_uploads`**:
   - Verification queue: `application_id`, `document_type` (`student_photo`, `tenth_marks_memo`, `transfer_certificate`, `study_certificate`, `birth_certificate`, `identity_proof`, `caste_certificate`), `original_filename`, `storage_path`, `file_size_kb`, `mime_type`, `verification_status` (`pending`, `verified`, `rejected`, `replacement_requested`), `reviewed_by`, `rejection_reason`.
5. **`admission_status_history`**:
   - Immutable audit trail of application transitions: `application_id`, `previous_status`, `new_status`, `changed_by`, `reason`, `created_at`.
6. **`admission_interviews`**:
   - Entrance evaluations: `application_id`, `campaign_id`, `interview_date`, `interview_time`, `venue_or_link`, `interviewer_name`, `attendance_status`, `score`, `comments`, `recommendation`.
7. **`admission_offers`**:
   - Formal admission offer letters: `application_id`, `offer_number` (`OFFER-YYYYMMDD-XXXX`), `branch_id`, `academic_year_id`, `issue_date`, `expiry_date`, `admission_fee_amount`, `status` (`issued`, `accepted`, `declined`, `expired`), `conditions`, `response_date`.
8. **`admission_enrollments`**:
   - Final matriculation records: `application_id`, `student_id`, `admission_number` (`ADM-YYYY-XXXX`), `academic_year_id`, `branch_id`, `year_id`, `section_id`, `enrollment_date`, `parent_user_id`, `parent_linked`, `fee_account_id`, `enrolled_by`.
9. **`admission_audit_logs`**:
   - Security audit logging for reviews, overrides, rankings, and personal data exports.

---

### 2. Core Business Logic Engines

**Backend Service**: `server/src/services/admission.service.js`

- **Unique Reference Number Generators**:
  - Application Number: `APP-YYYYMMDD-XXXX` (cryptographic random hex).
  - Offer Number: `OFFER-YYYYMMDD-XXXX`.
  - Admission Number: `ADM-YYYY-XXXX`.
- **Duplicate Prevention & Contact Uniqueness**:
  - Prevents an applicant from registering multiple applications under the same active campaign with the same email or mobile number.
- **Configurable Stream Eligibility Engine**:
  - Evaluates 10th matriculation score against branch cutoffs:
    - MPC (Mathematics, Physics, Chemistry): Minimum 60.00%
    - BiPC (Biology, Physics, Chemistry): Minimum 60.00%
    - MA (Mathematics & Arts): Minimum 50.00%
  - Automatically records rationale in `eligibility_notes`.
- **Merit Ranking & Branch Allocation**:
  - Automatically ranks candidates by previous matriculation percentage descending with tie-handling rules.
- **Offer Issuance & Acceptance Workflow**:
  - Generates verifiable offer vouchers with 15-day expiry windows and admission fee guidelines.
  - Candidate can accept or decline offer online.
- **Idempotent Student Enrollment Pipeline**:
  - Enforces atomic enrollment:
    1. Checks `admission_enrollments` to prevent duplicate matriculation.
    2. Generates unique collegiate Admission Number.
    3. Creates official `student_profiles` record in the database.
    4. Creates academic curriculum link in `student_enrollments`.
    5. Links parent account in `parent_profiles` and `parent_student_links`.
    6. Automatically configures student fee account and ledger via `FeeService.assignFeeStructureToStudent`.
    7. Updates application status to `enrolled`.

---

### 3. REST API Endpoints Catalog

**Mounted at `/api/v1/admissions`**:

| Method | Endpoint | Description | Access |
|:---|:---|:---|:---|
| `GET` | `/api/v1/admissions/campaigns` | List active admission campaigns with branch seat metrics | Public / Authenticated |
| `POST` | `/api/v1/admissions/campaigns` | Create new admission intake campaign | Admin / Principal |
| `GET` | `/api/v1/admissions/campaigns/:id` | Fetch detailed campaign profile and seat matrix | Public / Authenticated |
| `POST` | `/api/v1/admissions/campaigns/:id/publish` | Publish campaign to public website | Principal / Admin |
| `POST` | `/api/v1/admissions/applications` | Start new application draft | Public / Candidate |
| `PUT` | `/api/v1/admissions/applications/:id/draft` | Save intermediate multi-step application form | Candidate |
| `GET` | `/api/v1/admissions/applications/:id` | Fetch application details and uploaded documents | Candidate / Officer |
| `GET` | `/api/v1/admissions/applications` | List applications with campaign, status, and search filters | Admission Officer / Admin |
| `POST` | `/api/v1/admissions/applications/:id/submit` | Validate and officially submit application | Candidate |
| `GET` | `/api/v1/admissions/track/:number` | Secure public tracking via application reference & contact guard | Public / Candidate |
| `POST` | `/api/v1/admissions/applications/:id/documents` | Upload required certificate or photo | Candidate / Officer |
| `POST` | `/api/v1/admissions/documents/:documentId/verify` | Mark uploaded document as verified | Document Verifier / Officer |
| `POST` | `/api/v1/admissions/documents/:documentId/reject` | Reject document with replacement feedback | Document Verifier / Officer |
| `POST` | `/api/v1/admissions/applications/:id/evaluate` | Evaluate candidate eligibility against stream cutoff | Admission Officer |
| `GET` | `/api/v1/admissions/merit-lists` | Generate merit list ranked by percentage | Admission Officer / Admin |
| `POST` | `/api/v1/admissions/applications/:id/offer` | Issue formal admission offer letter | Principal / Admin |
| `POST` | `/api/v1/admissions/offers/:offerId/accept` | Accept admission offer | Candidate / Parent |
| `POST` | `/api/v1/admissions/applications/:id/enroll` | Execute final idempotent student enrollment | Principal / Admin |
| `GET` | `/api/v1/admissions/dashboard` | Admission metrics ribbon and branch seat occupancy | Admin / Officer |

---

### 4. Frontend User Experience & Management Portal

**Route**: `/admissions` — `AdmissionManagementPage.jsx`:
- **Executive Admission Metrics Ribbon**: Total Applications, Under Review, Eligible Candidates, Offers Accepted, Enrolled Students, and Seat Capacity meters.
- **Tab 1: Admission Campaigns**:
  - Displays published enrollment campaigns, intake dates, application fees, and branch seat capacities.
- **Tab 2: Multi-Step Online Application Wizard**:
  - Step 1: Personal Information (Name, DOB, gender, nationality, contact, residential address).
  - Step 2: Parent / Guardian Details (Father, Mother, occupation, phone, email).
  - Step 3: Previous Education & Preferences (School, Board, 10th percentage, hall ticket, preferred stream: MPC, BiPC, MA).
  - Step 4: Review & Final Submission with instant reference generation (`APP-YYYYMMDD-XXXX`).
- **Tab 3: Application Registry**:
  - Searchable list of registered candidates with real-time status badges (`SUBMITTED`, `UNDER_REVIEW`, `OFFER_ISSUED`, `OFFER_ACCEPTED`, `ENROLLED`).
  - Action buttons for issuing offers and executing final matriculation.
- **Tab 4: Document Verification Queue**:
  - Scrutinizes uploaded student photographs, 10th marks memos, and certificates with one-click `Verify` and `Reject` actions.
- **Tab 5: Merit Rankings & Offers**:
  - Automatically sorted merit list displaying scores and rank positions.
  - Action to dispatch formal admission offers.
- **Tab 6: Enrollment & Matriculation**:
  - Final enrollment execution modal with automated student profile creation, parent link, and fee account provisioning.
  - Printable official collegiate Enrollment Confirmation Card.
- **Perspective Switcher**: Preview views for Principal/Admin, Admission Officer, Applicant Portal ("My Application"), and Public Website Portal.

---

### 5. Automated Verification & Quality Assurance

- **Test Suite**: `scripts/test-admission-module.js`
- **Results**: **52 / 52 Unit & Integration Tests Passing Cleanly**
  - Group 1: Database Migration Schema Integrity (9 tests)
  - Group 2: Unique Identifier Generators (3 tests)
  - Group 3: Admission Campaign Management (5 tests)
  - Group 4: Application Draft Intake & Validation (5 tests)
  - Group 5: Document Uploads & Verification Rules (5 tests)
  - Group 6: Final Submission & Status Tracking (2 tests)
  - Group 7: Configurable Eligibility Engine (2 tests)
  - Group 8: Merit Rankings & Selection (3 tests)
  - Group 9: Admission Offer & Acceptance Workflow (3 tests)
  - Group 10: Idempotent Final Student Enrollment (4 tests)
  - Group 11: Admission Dashboard & Seat Analytics (2 tests)
  - Group 12: REST API Routes & Controllers (2 tests)
  - Group 13: Frontend Route & Bundle Verification (3 tests)
- **Monorepo Full Test Suite (`npm test`)**:
  - **661 / 661 Total Tests Passing across 16 Suites**
- **Production Client Build**:
  - `npm run build --prefix client` passed in 5.48s (`dist/assets/AdmissionManagementPage-iRr0MQ6T.js`: 37.10 kB).
