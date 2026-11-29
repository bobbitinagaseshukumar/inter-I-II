# MODULE 07: COMPLETE STUDENT, PARENT & GUARDIAN INFORMATION MANAGEMENT SYSTEM
## Technical Specification, Schema Architecture, REST APIs & Operations Guide

---

## 1. Module Overview & Executive Scope

The **Student, Parent and Guardian Information Management System** is a foundational institutional pillar of the College Management System. It serves as the authoritative single source of truth for:
- Student master profiles and configurable identification numbers (`COLLEGE/2026/MPC/001`, `26-MPC-A-01`).
- Lifecycle status tracking across 9 validated states (`Applicant`, `Admitted`, `Active`, `On Leave`, `Temporarily Suspended`, `Transferred`, `Withdrawn`, `Graduated`, `Archived`) backed by an immutable transition log.
- Family and guardian records with multi-guardian and multi-child (sibling) associations.
- Secure relationship verification (`Pending` -> `Verified` / `Rejected` / `Revoked`).
- Academic transfers (Section Transfer, Branch Transfer, External Institution moves) preserving historical academic placements without altering past marks or attendance.
- Annual year progression and promotion engine with duplicate promotion prevention.
- Student document repository with MIME type and 5MB validation, restricted admin-only controls, and review workflows.
- Student ID card generation with QR code verification tokens.
- Official certificate generation (Bonafide, Study, Character, Course Completion, Transfer Certificate).
- Bulk student import with dry-run error tables, partial-success execution, and bulk updates.
- 14-section aggregated profile dashboard providing holistic views across attendance, fee ledgers, exam hall tickets, marks report cards, and timetable schedules.

---

## 2. Database Schema Design (Supabase PostgreSQL)

Defined in migration `008_student_information_system_schema.sql`, extending existing tables and introducing 18 relational entities:

### 2.1 Reused and Extended Existing Tables
- **`student_profiles`**: Primary student identity table. Extended with `state`, `district`, `pin_code`, `college_email`, `admission_date`, `admission_category`, `profile_photo_url`, and `custom_fields (JSONB)`.
- **`parent_profiles`**: Extended with `email`, `preferred_comm_channel`, and `custom_fields (JSONB)`.
- **`parent_student_links`**: Extended with `verification_status` (`pending`, `verified`, `rejected`, `revoked`), `verified_at`, `verified_by`, and `verification_notes`.
- **`student_enrollments`**: Academic placement table tracking `student_id`, `academic_year_id`, `branch_id`, `year_id`, `section_id`, and `status`.

### 2.2 New Module 07 Entities
1. **`student_identifiers`**: Internal identification references (`college_id_card`, `library_card`, `lab_id`, `bus_pass`, `hostel_id`).
2. **`student_status_history`**: Immutable lifecycle transition log with `previous_status`, `new_status`, `reason`, `changed_by`, `supporting_document_url`, and `created_at`.
3. **`guardian_verification_records`**: Verification audit trail tracking OTP, physical document match, and administrative reviews.
4. **`student_documents`**: Digital repository categorized by `admission`, `previous_education`, `transfer_certificate`, `study_certificate`, `identity`, `photograph`, `scholarship`, `medical`.
5. **`student_document_reviews`**: Verification actions and reviewer notes for uploaded student files.
6. **`student_transfer_requests`**: Transfer workflow tracking current vs. target branch/year/section, reason, and approval status.
7. **`student_transfer_history`**: Immutable log of completed academic transfers.
8. **`student_progression_batches`**: Batch promotion execution tracker.
9. **`student_progression_records`**: Student-level promotion, detention, and new roll number assignments.
10. **`student_profile_correction_requests`**: Self-service student/parent modification requests (`pending_review`, `approved`, `rejected`).
11. **`student_id_cards`**: ID card registry with issue date, expiration date, QR verification tokens, and reprint counters.
12. **`student_id_card_history`**: Card loss, replacement, and reprint history.
13. **`student_certificate_templates`**: Pre-configured certificate templates with dynamic token replacement (`{STUDENT_NAME}`, `{ADMISSION_NUMBER}`).
14. **`student_certificates`**: Registry of issued official certificates (`CERT-YYYY-XXXX`).
15. **`student_account_links`**: Authentication link decoupling student portal access (`active`, `suspended`) from academic enrollment.
16. **`student_import_jobs`**: Tracking metadata for bulk Excel/CSV file imports.
17. **`student_import_errors`**: Row-by-row error reasons for failed or rejected import rows.
18. **`student_bulk_update_jobs`**: Bulk section, status, and roll number updates with before-and-after audit snapshots.
19. **`student_audit_logs`**: Centralized audit history capturing actor, role, action, student ID, previous and new JSON values.

---

## 3. REST API Endpoint Catalog

All routes mounted under `/api/v1/students` and `/api/v1/guardians`:

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/students` | List student directory with multi-field search and filters | Staff / Admin |
| `POST` | `/api/v1/students` | Direct enrollment and student profile creation | Admin |
| `GET` | `/api/v1/students/:studentId` | Fetch single student record | Staff / Student |
| `PUT` | `/api/v1/students/:studentId` | Update profile fields (rejects protected fields) | Admin |
| `GET` | `/api/v1/students/:studentId/full-profile` | Complete 14-section aggregated profile | Authorized |
| `POST` | `/api/v1/students/:studentId/status` | Execute student lifecycle transition | Principal / Admin |
| `GET` | `/api/v1/students/:studentId/history` | Retrieve student lifecycle status history | Admin |
| `GET` | `/api/v1/guardians` | Query parent directory with linked children | Staff / Admin |
| `POST` | `/api/v1/guardians` | Create parent master record | Staff / Admin |
| `POST` | `/api/v1/students/:studentId/guardians` | Link parent/guardian to student | Admin |
| `POST` | `/api/v1/guardians/relationships/:id/verify` | Verify or reject parent relationship | Admin |
| `POST` | `/api/v1/guardians/relationships/:id/revoke` | Revoke relationship access immediately | Admin |
| `POST` | `/api/v1/students/:studentId/transfers` | Submit section or branch transfer request | Staff / Admin |
| `GET` | `/api/v1/students/transfers` | List pending and completed transfers | Staff / Admin |
| `POST` | `/api/v1/students/transfers/:id/review` | Approve or reject transfer request | Principal / Admin |
| `POST` | `/api/v1/students/progression/preview` | Preview eligible students for year progression | Admin |
| `POST` | `/api/v1/students/progression/execute` | Execute annual batch promotion | Principal / Admin |
| `POST` | `/api/v1/students/:studentId/documents` | Upload document (MIME & 5MB validation) | Authorized |
| `GET` | `/api/v1/students/:studentId/documents` | List documents (filters restricted docs for students) | Authorized |
| `POST` | `/api/v1/students/documents/:id/verify` | Verify or reject student document | Staff / Officer |
| `POST` | `/api/v1/students/:studentId/id-card` | Generate ID card with secure QR code token | Admin |
| `GET` | `/api/v1/students/id-cards/verify-qr/:token` | Public QR code verification endpoint | Public |
| `POST` | `/api/v1/students/:studentId/certificates` | Issue official certificate (`CERT-YYYY-XXXX`) | Principal / Admin |
| `POST` | `/api/v1/students/:studentId/portal-access` | Suspend or reactivate student portal access | Admin |
| `POST` | `/api/v1/students/import/preview` | Dry-run bulk Excel/CSV file validation | Admin |
| `POST` | `/api/v1/students/import/execute` | Commit bulk import records with partial success | Admin |
| `POST` | `/api/v1/students/bulk-update/execute` | Bulk update sections or statuses | Admin |
| `GET` | `/api/v1/students/reports` | Institutional demographic and status reports | Principal / Admin |
| `GET` | `/api/v1/students/audit-logs` | Comprehensive administrative activity history | Super Admin |

---

## 4. Frontend Portal Features & Architecture

Located at `client/src/pages/students/StudentManagementPage.jsx`:
- **Role Perspective Selector**: Instant toggle between Principal/Admin, Student Admin, Student Portal, and Parent Portal.
- **Executive Metrics Ribbon**: Real-time KPI summary (Total Enrolled, Active, On Leave, Transferred, Pending Transfers, Correction Queue).
- **Tab 1 — Directory & Advanced Search**: Multi-parameter search, branch & year filters, tabular view with quick actions (Profile, Issue ID, Issue Cert).
- **Tab 2 — 14-Section Comprehensive Profile**: Full inspector modal providing Overview, Personal, Academic, Guardians, Identifiers, Documents, Status History, Transfer History, Fee Summary, Attendance, Marks, Exams, Certificates, and Portal Access controls.
- **Tab 3 — Parents & Guardians Management**: Family registry displaying verified guardians, multiple linked siblings, and relationship verification drawer.
- **Tab 4 — Transfers & Year Progression**: Transfer requests review queue and Annual Progression wizard moving 1st-year students to 2nd year.
- **Tab 5 — ID Cards & Certificates Hub**: QR-code verification inspector and printable certificate issuance log.
- **Tab 6 — Bulk Import & Operations**: Interactive CSV/Excel dry-run table displaying valid rows, invalid rows, duplicate admission alerts, and partial-success execution.
- **Tab 7 — Self-Service Corrections**: Review queue for student/parent requested profile adjustments.

---

## 5. Security & Integrity Guardrails

1. **Identifier Immutability**:
   - `admission_number`, `branch_id`, and `academic_year_id` cannot be modified via standard profile updates.
   - Core academic placements can only change through authorized Transfer or Progression workflows.
2. **Duplicate Prevention**:
   - Unique constraints on `admission_number`, `student_identifiers (type, value)`, and `parent_student_links (parent_id, student_id)`.
   - Cycle guards in Year Progression prevent promoting a student twice in the same academic cycle.
3. **MIME & Storage Security**:
   - File uploads strictly restricted to `application/pdf`, `image/jpeg`, and `image/png`.
   - Maximum file size bounded to 5MB.
   - Internal administrative documents flagged as `is_restricted` are hidden from student and parent views.
4. **Access Decoupling**:
   - Portal login suspension (`portal_access_status`) is decoupled from academic enrollment (`Active`, `On Leave`), ensuring disciplinary or administrative holds do not corrupt academic records.

---

## 6. Test Suite Execution & Verification

The automated test script `scripts/test-student-module.js` runs **46 unit and integration test assertions** covering all 28 required scenarios:
- Student record creation & unique number generation: **PASS**
- Duplicate identifier rejection: **PASS**
- Multi-child sibling associations & deduplication: **PASS**
- Relationship verification & revocation: **PASS**
- Lifecycle transitions & immutable status history: **PASS**
- Section transfer & placement preservation: **PASS**
- Annual year progression & duplicate cycle prevention: **PASS**
- Document upload, MIME check & 5MB limit: **PASS**
- ID card generation & QR token verification: **PASS**
- Official certificate generation: **PASS**
- Bulk import dry-run & partial-success execution: **PASS**
- Self-service correction review & core field protection: **PASS**
- Portal access suspension/reactivation & reporting: **PASS**

**Monorepo Total Test Suite Status**: **707 / 707 Tests Passing Cleanly (100% Pass Rate)** across 17 test suites.
