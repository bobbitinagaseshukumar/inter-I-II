# College ERP REST API Documentation (`/api/v1`)

**Base Path:** `/api/v1`  
**Authentication:** Bearer JWT via `Authorization: Bearer <accessToken>` or signed HTTP-only cookie (`accessToken`).  
**Request Correlation:** Every response carries `X-Request-Id` header and matching `requestId` JSON field.  
**Standard Success Envelope:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Human readable summary",
  "data": {},
  "meta": null,
  "requestId": "uuid-or-client-request-id"
}
```
**Standard Error Envelope:**
```json
{
  "success": false,
  "message": "Clear error message",
  "error": { "code": "ERROR_CODE", "details": null },
  "requestId": "uuid-or-client-request-id"
}
```
> Error codes include `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 ROUTE_NOT_FOUND` / `NOT_FOUND`, `409 IDEMPOTENCY_CONFLICT`, `429 TOO_MANY_REQUESTS`, and `500 INTERNAL_SERVER_ERROR`.

---

## 1. System Health & Public Endpoints

| Method | Endpoint | Role | Request / Query | Response & Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | — | API health, DB connectivity & latency (`_migrations` / pool ping) |
| `GET` | `/public/college-settings` | Public (Cached 30s) | — | College branding, theme colors, fonts, contact (`college_settings`) |
| `GET` | `/public/homepage-bundle` | Public (Cached 30s) | — | Sections, notices, news, events, holidays, achievements, toppers, gallery, branches (`homepage_section_settings`, `college_publications`, `academic_toppers`, `media_assets`, `branches`) |
| `GET` | `/public/reviews` | Public | — | Approved public reviews (`college_reviews`) |
| `POST` | `/public/reviews` | Public | `{ author_name, affiliation_type, rating (1-5), review_text, branch }` | Submits pending review (`college_reviews`) |

---

## 2. Authentication & Security (`/auth`)

| Method | Endpoint | Role | Validation & Fields | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public | `{ email, password, role? }` (`email` supports username/roll/emp ID) | Verifies bcrypt hash, increments/resets `failed_login_attempts`, sends MFA OTP if enabled (`users`, `security_events`) |
| `POST` | `/auth/verify-mfa` | Public (MFA Token) | `{ mfaToken, otp (6 digits) }` | Verifies OTP & issues JWT `accessToken` + `refreshToken` (`users`, `security_events`) |
| `POST` | `/auth/google` | Public | `{ idToken, email, name, role }` | Authenticates Firebase/Google verified user (`users`, `security_events`) |
| `POST` | `/auth/refresh` | Public (Refresh Cookie/Body) | `{ refreshToken }` | Rotates access token cleanly (`user_tokens`) |
| `POST` | `/auth/logout` | Authenticated | — | Revokes active token session (`user_tokens`, `security_events`) |

---

## 3. Institution Setup (`/academics`)

| Method | Endpoint | Role | Validation & Request Fields | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/academics/years` | Public / Auth | `?status=active` | Returns ordered term cycles (`academic_years`) |
| `POST` | `/academics/years` | Chairman, Principal, Super Admin | `createAcademicYearSchema`: `name`, `start_date`, `end_date > start_date`, `code?`, `terms?` | Inserts academic year (`academic_years`, `audit_logs`) |
| `PATCH` | `/academics/years/:id` | Chairman, Principal, Super Admin | `{ name?, start_date?, end_date?, status?, terms?, ...notes }` | Updates year details cleanly (`academic_years`) |
| `POST` | `/academics/years/:id/activate` | Chairman, Principal, Super Admin | — | Transactional switch marking only 1 year `is_current=TRUE` (`academic_years`, `audit_logs`) |
| `POST` | `/academics/years/:id/close` | Chairman, Principal, Super Admin | — | Marks cycle `closed` while keeping historical records (`academic_years`) |
| `POST` | `/academics/years/:id/archive` | Chairman, Principal, Super Admin | — | Marks cycle `archived` read-only (`academic_years`) |
| `GET` | `/academics/branches` | Public / Auth | `?status=active` | Branches with live section & student counts (`branches`, `sections`, `student_enrollments`) |
| `POST` | `/academics/branches` | Chairman, Principal, Super Admin | `createBranchSchema`: `code`, `name`, `seat_capacity`, `coordinator_name`, `show_on_website` | Inserts academic stream (`branches`) |
| `PATCH` | `/academics/branches/:id` | Chairman, Principal, Super Admin | `{ name?, seat_capacity?, is_active?, show_on_website?, coordinator_name? }` | Updates branch & visibility (`branches`) |
| `GET` | `/academics/sections` | Public / Auth | `?branchId=&yearId=&academicYearId=` | Section list with room & strength (`sections`, `branches`, `years`, `classrooms`, `student_enrollments`) |
| `POST` | `/academics/sections` | Chairman, Principal, Super Admin | `createSectionSchema`: `branch_id`, `year_id`, `name`, `max_capacity`, `class_teacher_name?` | Prevents duplicate section name under same scope (`sections`) |
| `POST` | `/academics/sections/:sectionId/students` | Chairman, Principal, Super Admin | `{ student_id }` | Places/transfers student safely inside transaction (`student_enrollments`, `student_profiles`) |
| `GET` / `POST` / `PATCH` | `/academics/subjects` | Auth (`POST`/`PATCH`: Admin) | `{ code, name, subject_type, max_marks, pass_marks, weekly_hours }` | Curriculum subject master (`subjects`) |
| `GET` / `POST` | `/academics/classrooms` | Auth (`POST`: Admin) | `{ room_number, building_name, room_type, capacity }` | Campus lecture halls & labs (`classrooms`) |
| `GET` / `POST` | `/academics/faculty-assignments` | Auth (`POST`: Admin) | `{ section_id, subject_id, faculty_id, weekly_hours }` | Allocates faculty without conflict (`faculty_assignments`) |

---

## 4. People & Student Operations (`/students`, `/chairman-control`)

| Method | Endpoint | Role | Request Fields & Notes | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/students` | Staff / Executive | `?search=&branch_id=&section_id=&page=&limit=` | Paginated student directory (`student_profiles`, `student_enrollments`) |
| `POST` | `/chairman-control/students` | Chairman, Principal | `enforceIdempotency()` + `createFullStudentSchema`: personal + parent + branch/section + initial fee + password | Transactional provisioning across `users`, `student_profiles`, `student_enrollments`, `parent_profiles`, `parent_student_links`, `student_fee_accounts`, `admin_audit_logs` |
| `GET` | `/chairman-control/students/:id/dossier` | Chairman, Principal | — | Aggregated profile, fees, transactions, documents, attendance, marks & complaints |
| `GET` / `POST` | `/chairman-control/faculty` | Chairman, Principal | `{ first_name, last_name, email, password, department_id, designation, role_name }` | Creates faculty/staff user & profile (`users`, `faculty_profiles`) |
| `GET` / `POST` | `/chairman-control/accountants` | Chairman, Super Admin | `{ full_name, email, password, phone, employee_code }` | Creates accountant user & profile (`users`, `accountant_profiles`, `accountant_permissions`) |
| `GET` / `POST` | `/students/transfers` | Auth / Executive | `{ student_id, target_section_id, reason }` | Formal transfer workflow (`student_transfers`, `student_enrollments`) |

---

## 5. Fees, Payments & Financial Accounting (`/fees`, `/payments`, `/accountant`)

| Method | Endpoint | Role | Validation & Safety | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/fees/heads`, `/fees/structures` | `GET`: Auth, `POST`: Finance Admin | Fee categories and multi-item structures | `fee_heads`, `fee_structures`, `fee_structure_items` |
| `GET` | `/fees/students/:studentId` | Auth (Self / Parent / Finance Admin) | Aggregated single-student balance, installments, concessions | `student_fee_accounts`, `fee_installments`, `student_concessions` |
| `POST` | `/fees/students/:studentId/assign` | Finance Admin | `enforceIdempotency()` | `student_fee_accounts`, `student_fee_charges`, `fee_ledger_entries` |
| `POST` | `/payments/razorpay/create-order` | Auth | `enforceIdempotency()` | `payment_orders` |
| `POST` | `/payments/razorpay/verify` | Auth | `enforceIdempotency()` HMAC SHA-256 signature verification | `payments`, `payment_receipts`, `student_fee_accounts`, `fee_ledger_entries` |
| `POST` | `/payments/offline` | Auth | `enforceIdempotency()` + `offlinePaymentSchema`: `{ studentId, amount, paymentMethod, referenceNumber }` | Submits pending UTR/bank proof **without reducing balance** (`offline_payment_submissions`) |
| `POST` | `/payments/offline/:id/verify` | Accountant, Principal, Chairman | `enforceIdempotency()` transactional verification | Verifies UTR proof, credits `student_fee_accounts`, writes `payments`, `payment_receipts`, and append-only `fee_ledger_entries` |
| `POST` | `/accountant/cash-collection` | Accountant, Principal, Chairman | Transactional cash counter collection + receipt generation | `payments`, `payment_receipts`, `cash_registers`, `fee_ledger_entries`, `accountant_activity_logs` |

---

## 6. Attendance, Examinations & Marks (`/attendance`, `/examinations`, `/marks`)

| Method | Endpoint | Role | Description | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `POST` / `GET` | `/attendance/sessions` | Faculty, Principal, Chairman | Period-wise attendance marking & lookup | `attendance_sessions`, `attendance_records` |
| `PATCH` | `/attendance/corrections/:id/review` | Faculty, Principal, Chairman | Correction workflow with mandatory reason | `attendance_correction_requests`, `attendance_records`, `attendance_audit_logs` |
| `GET` / `POST` | `/examinations` | Staff / Executive | Exam cycle creation & schedule validation | `examinations`, `examination_subjects`, `examination_halls`, `hall_tickets` |
| `POST` | `/marks/sessions/:id/bulk` | Faculty, Principal, Chairman | Bulk score entry + submit/verify/approve/publish workflow | `assessment_sessions`, `student_marks`, `marks_audit_logs` |

---

## 7. Communication, Complaints, Publications, Storage & Governance (`/chairman-control`, `/storage`, `/admin`)

| Method | Endpoint | Role | Validation & Notes | Tables Affected |
| :--- | :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/chairman-control/emails`, `/emails/send` | Chairman, Principal | Resolves target group emails, dispatches via Brevo API | `email_dispatch_logs` |
| `GET` / `POST` / `PATCH` | `/chairman-control/complaints` | `GET`/`POST`: Auth (scoped), `PATCH`: Executive | `complaintCreateSchema` (`PATCH` assigns staff, internal remarks, public reply, resolve/reopen) | `complaints`, `complaint_replies` |
| `GET` / `POST` / `PATCH` | `/chairman-control/toppers` | Chairman, Principal | Rank holders showcase & homepage publishing toggle | `academic_toppers` |
| `GET` / `POST` / `PATCH` / `DELETE` | `/chairman-control/media` | Chairman, Principal | Campus gallery & media assets library | `media_assets` |
| `POST` / `GET` / `DELETE` | `/storage/upload`, `/storage`, `/storage/:id` | Auth (`DELETE`: Admin; `restricted`: Staff/Owner) | `fileUploadSchema` MIME & byte limit check, SHA-256 checksum, Supabase Object Storage upload + metadata persistence | `file_metadata`, `audit_logs`, `admin_audit_logs` |
| `GET` / `PUT` | `/admin/college-settings` | Chairman, Principal, Super Admin | Updates homepage, contact, theme colors, footer & invalidates public/settings cache | `college_settings`, `admin_audit_logs` |
| `GET` / `PUT` | `/chairman-control/permissions` | Chairman, Super Admin | Role-based module permissions matrix | `role_permissions` |
| `GET` | `/chairman-control/reports/:type` | Chairman, Principal | Aggregated reports (`students`, `admissions`, `fees`, `transactions`, `cash`, `branches`, `faculty`, `complaints`, `publications`, `attendance`, `examinations`) | Live SQL read-only aggregations |
| `GET` / `POST` | `/chairman-control/custom-modules*` | Auth (`POST`: Chairman) | Metadata-driven custom modules, fields, and dynamic JSONB records | `custom_modules`, `custom_module_fields`, `custom_module_records` |
| `GET` | `/admin/audit-logs` | Chairman, Principal, Super Admin | Chronological immutable audit entries (DB trigger forbids UPDATE/DELETE) | `admin_audit_logs`, `audit_logs` |
