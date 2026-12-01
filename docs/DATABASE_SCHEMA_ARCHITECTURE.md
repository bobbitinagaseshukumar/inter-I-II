# College ERP — Normalized Database Schema & Relationship Architecture

**Document Version:** 1.0  
**Database Engine:** PostgreSQL 16 (Neon / Supabase Managed PostgreSQL via `pg` Pool + SSL)  
**Primary Key Strategy:** `UUID` (`gen_random_uuid()`) for distributed entity, transactional, financial, communication, document, and audit records; `SERIAL` (`INTEGER`) for compact structural lookup/configuration masters (`roles`, `branches`, `academic_years`, `years`, `sections`, `subjects`, `examinations`, `fee_heads`, `fee_structures`).  
**Total Baseline Tables Audited:** 228 base tables (`000`–`018`) + Migration `019` foundation hardening (`colleges`, `file_metadata`, `api_idempotency_keys`). All 228 audited tables enforce explicit `PRIMARY KEY`, with 633 foreign-key relationships and 517+ indexes.

---

## 1. Architectural Separation of Concerns

| Layer Classification | Purpose & Mutation Rules | Representative Tables |
| :--- | :--- | :--- |
| **Institutional Master Data** | Academic structure, branches, subjects, physical rooms, campuses | `colleges`, `academic_years`, `branches`, `years`, `sections`, `subjects`, `classrooms`, `departments` |
| **People & Identity Data** | Canonical users, role assignments, student/faculty/accountant/parent profiles | `users`, `roles`, `user_sessions`, `role_permissions`, `student_profiles`, `parent_profiles`, `parent_student_links`, `faculty_profiles`, `accountant_profiles`, `admin_profiles` |
| **Admissions & Enrollment** | Multi-stage applicant workflow leading strictly to immutable admission-to-enrollment promotion | `admission_campaigns`, `admission_applications`, `admission_document_uploads`, `admission_interviews`, `admission_offers`, `admission_enrollments`, `student_enrollments` |
| **Academic Execution Data** | Curriculum mappings, timetable slots, attendance sessions, exams, grading & historical marks | `curriculum_structures`, `faculty_assignments`, `timetable_entries`, `attendance_sessions`, `attendance_records`, `examinations`, `examination_subjects`, `assessment_configs`, `student_marks`, `hall_tickets` |
| **Financial & Treasury Ledger** | Versioned fee structures, student accounts, append-only double-entry/ledger records, payments & receipts | `fee_heads`, `fee_structures`, `student_fee_accounts`, `fee_installments`, `payment_orders`, `payments`, `offline_payment_submissions`, `payment_receipts`, `fee_ledger_entries`, `cash_registers`, `cash_deposit_records`, `financial_transactions` |
| **Communication & Grievances** | Targeted circulars, email dispatch records, real-time notifications, persisted multi-role complaint threads | `email_dispatch_logs`, `notifications`, `complaints`, `complaint_replies` |
| **Publications & Public Web** | College publications, rank holders, campus media gallery, homepage sections, theme settings | `college_publications`, `college_notices`, `college_news_articles`, `college_events`, `college_holidays`, `college_achievements`, `academic_toppers`, `media_assets`, `college_settings`, `login_portal_settings`, `college_reviews` |
| **System Governance & Storage** | Immutable audit trails, correlation tracking, idempotency guard, object storage metadata, dynamic custom modules | `audit_logs`, `admin_audit_logs`, `security_events`, `file_metadata`, `api_idempotency_keys`, `custom_modules`, `custom_module_fields`, `custom_module_records`, `_migrations` |

---

## 2. Entity Relationship Architecture (ERD)

```mermaid
erDiagram
    colleges ||--o{ academic_years : operates
    academic_years ||--o{ branches : configures
    branches ||--o{ sections : partitions
    years ||--o{ sections : classifies
    academic_years ||--o{ student_enrollments : tracks
    branches ||--o{ student_enrollments : assigns
    sections ||--o{ student_enrollments : houses

    users ||--|| roles : holds
    roles ||--o{ role_permissions : grants
    users ||--o| student_profiles : owns
    users ||--o| faculty_profiles : owns
    users ||--o| accountant_profiles : owns
    users ||--o| parent_profiles : owns
    parent_profiles ||--o{ parent_student_links : links
    student_profiles ||--o{ parent_student_links : linked_to
    student_profiles ||--o{ student_enrollments : history

    branches ||--o{ subjects : offers
    faculty_profiles ||--o{ faculty_assignments : teaches
    sections ||--o{ faculty_assignments : scheduled_in
    subjects ||--o{ faculty_assignments : covers

    admission_campaigns ||--o{ admission_applications : collects
    admission_applications ||--o{ admission_offers : issues
    admission_applications ||--o| student_profiles : converts_to

    student_profiles ||--o{ attendance_records : attends
    student_profiles ||--o{ student_marks : earns
    student_profiles ||--o{ student_fee_accounts : owes
    student_fee_accounts ||--o{ fee_installments : splits
    student_fee_accounts ||--o{ payments : receives
    payments ||--|| payment_receipts : certifies
    student_fee_accounts ||--o{ fee_ledger_entries : records

    users ||--o{ complaints : submits
    complaints ||--o{ complaint_replies : threads
    users ||--o{ audit_logs : audited_by
    users ||--o{ file_metadata : uploads
```

---

## 3. Core Integrity & Relationship Rules Enforced

1. **Academic Hierarchy & Historical Preservation**:
   - `Academic Year → Branch → Section → Student Enrollment` preserves historical term placement inside `student_enrollments` so advancing a student into a new academic year or section never overwrites past attendance, exam marks, or fee balances.
   - Active roll numbers are constrained cleanly via partial unique index `uq_enrollment_roll_per_scope` on `(academic_year_id, branch_id, section_id, roll_number)` where `roll_number IS NOT NULL AND status = 'active'`.
2. **Financial Ledger & Anti-Duplication**:
   - Student balances (`student_fee_accounts.balance_due`) change **only** inside database transactions (`withTransaction`) paired with verified `payments`, `payment_receipts`, and append-only `fee_ledger_entries`.
   - Critical financial and admission mutations validate `Idempotency-Key` headers backed by `api_idempotency_keys` to eliminate accidental double-charges or duplicate payment deductions.
3. **Immutable Audit & Ledger Protection**:
   - `audit_logs`, `admin_audit_logs`, and `fee_ledger_entries` are protected at the PostgreSQL engine level by the `prevent_audit_mutation()` trigger, which rejects `UPDATE` and `DELETE` operations even outside application code.
4. **Object Storage Metadata Discipline**:
   - Binary files (photos, PDF certificates, UTR proofs, circulars, toppers media) are uploaded to the configured object storage bucket (`STORAGE_BUCKET`) or managed storage target, while PostgreSQL stores only metadata and storage URIs inside `file_metadata` (never bulky raw binaries inside transactional tables).
5. **Legacy Overlap Inventory (Preserved Non-Destructively)**:
   - Inspection of the live 228 tables identified empty legacy tables `announcements` (0 rows) and `events` (0 rows) superseded by the active unified `college_publications` + `college_notices` + `college_events` hierarchy (`012_admin_control_publications_schema.sql`). Both legacy tables are preserved non-destructively while all new reads/writes target `college_publications`.

---

## 4. Migration Safety & Rollback Checklist

1. Every migration runs inside `migrate.js` with SHA-256 checksum verification tracked in `_migrations`.
2. Migration `019_erp_foundation_hardening.sql` uses `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `CREATE OR REPLACE FUNCTION` exclusively — **zero tables or columns are dropped**.
3. Triggers (`prevent_audit_mutation`, `touch_updated_at`) are reversible cleanly with `DROP TRIGGER IF EXISTS ...` without touching row data.
