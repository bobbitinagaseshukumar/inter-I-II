# PostgreSQL Database Schema & Architecture Specifications

## 1. Database Architectural Decisions

### Supabase PostgreSQL with Native Connection Pooling
- **Driver**: Node.js PostgreSQL Client (`pg` with `pg.Pool`).
- **Target Host**: Supabase PostgreSQL (Supports transaction pooler on port `6543` / session pooler on port `5432`).
- **Rationale**:
  - Direct connection pooling with `pg` provides minimum latency and maximum compatibility with standard SQL constructs, transactions, and migration scripts.
  - Native connection pooling manages idle client timeouts (`DB_IDLE_TIMEOUT=30000ms`), client acquisition limits (`DB_POOL_MAX=10`), and TLS encryption (`ssl: { rejectUnauthorized: false }`) required for cloud hosts (Render to Supabase).
  - Eliminates SDK overhead and vendor lock-in for critical relational operations while retaining full compatibility with Supabase Storage and auth integrations.

### Transaction Management (`withTransaction`)
- Isolated transactional operations are guaranteed using `withTransaction(async (client) => { ... })`.
- Automatically executes `BEGIN`, executes caller queries, commits on success (`COMMIT`), rolls back immediately upon any error (`ROLLBACK`), and releases the client in a guaranteed `finally` block to prevent connection pool leaks.

---

## 2. Migration System & Version Control

- **Tracking Table**: `_migrations` in public schema.
  - Columns: `id SERIAL`, `name VARCHAR(255) UNIQUE`, `checksum VARCHAR(64)`, `execution_time_ms INT`, `applied_at TIMESTAMPTZ`.
- **Migration Runner**: `server/src/database/migrate.js`.
  - Commands:
    - Apply pending migrations: `npm run db:migrate`
    - View migration status: `npm run db:status`
    - Seed master defaults: `npm run db:seed`
  - Atomic Execution: Every migration file runs inside its own database transaction.

### Versioned Migration Catalog:
1. `000_schema_migrations_table.sql`: Creates `_migrations` tracking table, enables `uuid-ossp` and `pgcrypto` extensions, and creates `update_updated_at_column()` trigger function.
2. `001_initial_schema.sql`: Full 50-table relational schema with foreign key constraints, indexes, and initial master seeds.

---

## 3. Schema Design Standards

- **Naming Conventions**: Strict `snake_case` for all table names and column names.
- **Primary Keys**: UUID v4 (`DEFAULT gen_random_uuid()`) for user-facing and transaction records; `SERIAL`/`BIGSERIAL` for high-throughput lookup rows.
- **Foreign Keys**: Explicit `ON DELETE RESTRICT` for financial and academic audits to prevent accidental deletion of critical records; `ON DELETE CASCADE` for tightly bound dependent records (e.g. `parent_student_links`, `admission_documents`).
- **Timestamps**: `created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP` and `updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP` maintained via automated database triggers.
- **Soft Deletion**: Sensitive records (`branches`, `users`, `students`) include `is_deleted BOOLEAN DEFAULT FALSE` and `deleted_at TIMESTAMPTZ`.

---

## 4. Row Level Security (RLS) & Database Security

- **Principle of Least Privilege**: Privileged operations execute strictly through the backend Express layer with authenticated role verification.
- **Credential Protection**:
  - `SUPABASE_SERVICE_ROLE_KEY` and database connection strings are never exposed to the frontend React bundle or client-side storage.
  - Passwords salted and hashed with `bcryptjs` (cost factor 10).
- **Future RLS Guidelines**:
  - Tables containing student and parent data will have RLS enabled with granular user-id ownership checks (e.g., `auth.uid() = user_id`) to ensure defense-in-depth even if queries bypass application layers.
  - Administrative roles (`principal`, `super_admin`) hold elevated permissions validated through the backend JWT authorization middleware.

---

## 5. Master Entity Groups (50 Relational Tables)

### Group A: Identity & Access Management
1. `roles`: Core system roles (`super_admin`, `principal`, `admin_staff`, `faculty`, `student`, `parent`, `accountant`, `admission_staff`).
2. `users`: Master credentials table (`email`, `password_hash`, `role_id`, `is_active`, `last_login`).
3. `user_tokens`: Refresh tokens, device fingerprints, and revocation statuses.
4. `audit_logs`: Administrative actions log (`user_id`, `action`, `entity_type`, `entity_id`, `ip_address`, `metadata`).

### Group B: Academic Hierarchy & Structure
5. `college_settings`: Dynamic branding, college name, code, principal details, contact info.
6. `academic_years`: E.g., `2025-2026`, `2026-2027` with `is_current` flag.
7. `years`: E.g., `1st Year`, `2nd Year` (extensible to 3rd/4th years).
8. `branches`: Configurable courses (`MPC`, `BiPC`, `MA`, custom streams).
9. `sections`: Sections linked to branch and year (`Section A`, `Section B`).
10. `classrooms`: Physical room mappings with capacity.
11. `labs`: Laboratory details, facilities, safety equipment, and photos.
12. `lab_incharges`: Mapping faculty as lab in-charges.
13. `departments`: Academic faculties/departments.
14. `subjects`: Curricular subjects, theory/practical flags, credit hours.

### Group C: User Profiles & Academic Associations
15. `student_profiles`: Student personal information, admission number, roll number, DOB, blood group, address, emergency contact.
16. `parent_profiles`: Parent/guardian personal data, occupation, annual income, phone.
17. `parent_student_links`: Many-to-many relationship supporting multi-child tracking and shared parentage.
18. `faculty_profiles`: Faculty details, designation, qualification, experience, photo.
19. `admin_profiles`: Admin staff details and designated module permissions.
20. `student_enrollments`: Mapping student to `academic_year`, `year`, `branch`, and `section`.
21. `faculty_assignments`: Mapping faculty to `branch`, `section`, and `subject`.

### Group D: Attendance & Academics
22. `attendance_sessions`: Daily/period-level attendance sessions created by faculty/admin.
23. `attendance_records`: Individual student attendance (`present`, `absent`, `late`, `leave`).
24. `attendance_correction_requests`: Student/parent requests for attendance dispute resolution.
25. `examinations`: Exam schedules (Term 1, Midterm, Annual) with date ranges.
26. `examination_subjects`: Exam-to-subject mappings with maximum/passing marks.
27. `marks`: Marks secured per student per subject with grades, internal/external splits.

### Group E: Financial & Fee Management
28. `fee_structures`: Base fee templates per academic year, branch, and student year.
29. `student_fee_accounts`: Fee ledger per student (total payable, scholarship/discount, net due).
30. `fee_installments`: Due dates and split amounts per installment.
31. `payment_orders`: Orders generated for Razorpay gateway with unique order keys.
32. `payments`: Verified payments with transaction IDs, mode, amount, and receipt number.
33. `payment_transactions`: Raw gateway log, signature audit, and status transitions.

### Group F: Admissions & Digital Workflows
34. `admission_applications`: Online admission forms submitted by prospective students.
35. `admission_documents`: Uploaded certificates (10th marks memo, transfer certificate, caste, photo).
36. `admission_reviews`: Decision logs, reviewer comments, approval/rejection audit.

### Group G: Daily Operations, Academic Workflows & Communication
37. `complaints`: Grievances submitted by students/parents, status tracking, confidentiality flags.
38. `complaint_replies`: Conversation history and Principal responses.
39. `announcements`: College-wide, branch-specific, or year-specific notices.
40. `events`: College events, dates, venue, registration links, and gallery.
41. `college_developments`: Updates on new infrastructure, labs, and achievements.
42. `reviews`: Moderated public college reviews and star ratings.
43. `timetable`: Master weekly timetable headers.
44. `timetable_entries`: Day of week, period timing, subject, faculty, classroom.
45. `homework`: Assignments created by faculty with deadlines and attachment links.
46. `homework_submissions`: Student submission uploads and faculty evaluations.
47. `classwork`: Daily lecture summaries and notes.
48. `study_materials`: Downloadable PDFs, slides, and syllabus sheets.
49. `online_classes`: Meeting schedules with Zoom/video conferencing links.
50. `notifications`: In-app notification queue for users.
