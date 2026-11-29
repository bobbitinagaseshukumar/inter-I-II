# MODULE 12: COMPLETE COLLEGE LIBRARY MANAGEMENT SYSTEM, BOOK CATALOGUE, CIRCULATION, DIGITAL LIBRARY & STUDENT SERVICES
## Technical Specification, Supabase Schema, REST APIs & Verification Report

---

## 1. Executive Summary & Architecture Overview

The **College Library Management System (Module 12)** provides an enterprise-grade, end-to-end management platform for the college's physical and digital academic collections. It governs the full resource lifecycle: acquisitions, cataloguing, physical copy inventory, barcode/QR tracking, member eligibility, circulation policies, issue/return desks, waitlist queue reservations, renewals, damage/loss incident adjudication, overdue fine accounting, periodicals subscriptions, e-learning digital archives, and stock auditing.

```
College Central Library Infrastructure
├── Locations & Collections (Main, Science Dept, Reading Rooms, Digital Lab)
├── Book Catalogue Master (Titles, Authors, Publishers, ISBN-10/13, Shelf/Rack)
│   └── Physical Copy Inventory (Unique Accession Numbers, Barcodes, Conditions, Status)
├── Library Membership (Linked to Users, Students, Faculty, Staff)
├── Configurable Circulation Policy Engine (Loan Caps, Durations, Grace Periods, Fines)
├── Circulation Operations Desk
│   ├── Book Issue (Atomic Lock, Quota Check, Due Date Calculation, Slip Receipt)
│   ├── Book Return (Condition Inspection, Overdue Fine Assessment, Receipt)
│   └── Book Renewal (Remaining Eligibility Check, Reservation Priority Guard)
├── Book Reservations & Waitlist Priority Queue (FIFO Ordering, Collection Deadline)
├── Overdue Tracking & Fine Accounting (Daily Rates, Payments, Waiver Approvals)
├── Lost, Damaged & Missing Resource Incident Management
├── Acquisitions & Procurement (Faculty Suggestions, Multi-stage Approvals, Auto-accession)
├── Periodicals & Journals (Subscriptions, Issues Received Tracking)
├── Digital Library & E-Resources (Access Controls, Downloads, Analytics)
├── Physical Stock Auditing & Discrepancy Reconciliation
└── Multi-Perspective Interfaces (Librarian Desk, Student Self-Service, Faculty Self-Service)
```

---

## 2. Strict Technology & Architecture Compliance

1. **Frontend**: React 18 + Vite + JavaScript (no TypeScript migration).
2. **Backend**: Node.js + Express REST API pipeline with standard JSON response envelopes (`ApiResponse`, `ApiError`).
3. **Database**: Supabase PostgreSQL migration script `010_library_management_schema.sql` (11th monotonic migration), with UUIDs, foreign keys, constraints, and audit logs.
4. **Authentication & RBAC**: Reused existing authentication and token verification system. Added `librarian` role (`ROLES.LIBRARIAN: 'librarian'`, hierarchy level 65) with role-specific navigation and perspectives.
5. **Master Data Integrity**: Genuinely new module that does **not** duplicate student profiles, faculty profiles, branches, departments, or authentication credentials. Reuses existing IDs.

---

## 3. Database Schema Design (`010_library_management_schema.sql`)

### 3.1 Relational Tables Created

| Table Name | Description | Key Constraints & Indexes |
| :--- | :--- | :--- |
| `libraries` | Physical and departmental library locations | `code` UNIQUE, `location_type`, operating schedule JSONB |
| `library_categories` | Configurable subject classification hierarchy | `code` UNIQUE, `parent_id` self-reference |
| `library_authors` | Author master directory | Indexed by `name` |
| `library_publishers` | Publisher directory with contact and website | `name` UNIQUE |
| `library_books` | Master catalogue titles | Indexed by `title`, `isbn_13`, `primary_author`, `subject` |
| `library_book_copies` | Physical copy inventory | `accession_number` UNIQUE, `barcode` UNIQUE, CHECK status |
| `library_memberships` | Membership cards linked to institutional users | `user_id` UNIQUE, `member_number` UNIQUE, status CHECK |
| `library_circulation_policies` | Borrowing policy rules per member category | `code` UNIQUE, loan days, fine rates, max renewals |
| `library_loans` | Active and historical circulation loans | `loan_number` UNIQUE, `policy_snapshot` JSONB, indexed |
| `library_loan_renewals` | Historical loan extension events | Links to `loan_id`, records channel & reason |
| `library_reservations` | Book reservation and waitlist queue | `reservation_number` UNIQUE, queue ordering, deadline |
| `library_fines` | Overdue and incident fine accounts | `fine_reference` UNIQUE, balance tracking, status CHECK |
| `library_fine_payments` | Fine payment transaction receipts | `receipt_number` UNIQUE, links to `fine_id` |
| `library_fine_waiver_requests` | Formal waiver requests and approvals | Status (`pending`, `approved`, `rejected`) |
| `library_resource_incidents` | Damage, missing, or lost resource reports | `incident_number` UNIQUE, assessed replacement costs |
| `library_acquisition_requests` | Faculty & dept book purchase suggestions | `request_number` UNIQUE, multi-stage approval workflow |
| `library_purchase_orders` | Orders issued to suppliers & receiving log | `po_number` UNIQUE, delivery status tracking |
| `library_periodicals` | Subscriptions to academic journals & magazines | `issn`, subscription renewal dates, frequency |
| `library_periodical_issues` | Log of received physical & digital issues | Volume, issue number, rack location |
| `library_digital_resources` | E-books, model papers, video links | Access types (`college_only`, `public`, `licensed`) |
| `library_digital_resource_access_logs` | Audit trail of digital views & downloads | User ID, resource ID, timestamp, IP address |
| `library_inventory_sessions` | Physical shelf audit sessions | Session code, expected vs scanned vs missing counts |
| `library_inventory_scans` | Individual barcode audit verification scans | Scanned barcode, location check, verification status |
| `library_audit_logs` | System audit log of all library actions | Actor ID, action type, entity ID, JSONB details |

---

## 4. REST API Endpoint Catalog

All routes mounted under `/api/v1/library`:

| Method | Endpoint | Description | Access Control |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/library/dashboard` | Real-time library KPI metrics and circulation breakdown | Librarian / Admin |
| `GET` | `/api/v1/library/locations` | List all library locations and operating schedules | All Users |
| `POST` | `/api/v1/library/locations` | Create/configure new library branch collection | Admin / Chief Librarian |
| `GET` | `/api/v1/library/categories` | List academic book categories | All Users |
| `POST` | `/api/v1/library/categories` | Add custom academic category | Librarian / Admin |
| `GET` | `/api/v1/library/books` | Search book catalogue with category & availability filters | All Users |
| `POST` | `/api/v1/library/books` | Add new book title with initial copy generation | Librarian / Admin |
| `GET` | `/api/v1/library/books/:id` | Full title details, physical copies & loan history | All Users |
| `PUT` | `/api/v1/library/books/:id` | Update catalogue metadata & shelf allocation | Librarian / Admin |
| `POST` | `/api/v1/library/books/:id/archive` | Soft-archive title preserving circulation history | Librarian / Admin |
| `GET` | `/api/v1/library/copies` | List physical copies inventory | Librarian / Admin |
| `POST` | `/api/v1/library/copies` | Add physical copy with accession and barcode | Librarian / Admin |
| `GET` | `/api/v1/library/copies/barcode/:code` | Identify copy from barcode or accession number | Librarian / Scanner |
| `GET` | `/api/v1/library/members` | List registered library members | Librarian / Admin |
| `POST` | `/api/v1/library/members` | Issue library membership to student or faculty | Librarian / Admin |
| `GET` | `/api/v1/library/members/:id` | Member profile, active loans, quota & unpaid fines | Librarian / Member |
| `PATCH`| `/api/v1/library/members/:id/status`| Suspend, activate, or close membership | Librarian / Admin |
| `GET` | `/api/v1/library/policies` | List active circulation policies by role | Librarian / Admin |
| `POST` | `/api/v1/library/circulation/issue` | Atomic book issue with policy due date calculation | Librarian Desk |
| `POST` | `/api/v1/library/circulation/return` | Book return, condition inspection & fine calculation | Librarian Desk |
| `POST` | `/api/v1/library/circulation/renew` | Extend loan duration with reservation priority check | Member / Librarian |
| `GET` | `/api/v1/library/reservations` | List reservations and waitlist queues | Librarian / Member |
| `POST` | `/api/v1/library/reservations` | Reserve unavailable book title (FIFO queue) | Student / Faculty |
| `POST` | `/api/v1/library/reservations/:id/cancel` | Cancel reservation and release copy | Member / Librarian |
| `GET` | `/api/v1/library/fines` | List outstanding and paid library fines | Librarian / Member |
| `POST` | `/api/v1/library/fines/payments` | Record fine payment and generate payment receipt | Librarian / Accountant |
| `POST` | `/api/v1/library/fines/waivers` | Request fine waiver (medical / institutional exemption) | Member / Librarian |
| `PATCH`| `/api/v1/library/fines/waivers/:id/decision`| Approve or reject waiver request | Principal / Admin |
| `GET` | `/api/v1/library/incidents` | List lost or damaged book incidents | Librarian / Admin |
| `POST` | `/api/v1/library/incidents` | Log resource incident and assess replacement cost | Librarian / Staff |
| `GET` | `/api/v1/library/acquisitions` | List book acquisition requests | Faculty / Librarian |
| `POST` | `/api/v1/library/acquisitions` | Submit book purchase recommendation | Faculty / Dept Head |
| `PATCH`| `/api/v1/library/acquisitions/:id/review` | Approve/reject acquisition request | Principal / Librarian |
| `POST` | `/api/v1/library/acquisitions/:id/receive` | Goods receiving & auto-generate accession records | Chief Librarian |
| `GET` | `/api/v1/library/periodicals` | List academic journals and magazines | All Users |
| `POST` | `/api/v1/library/periodicals/:id/issues` | Log received volume/issue number | Librarian Desk |
| `GET` | `/api/v1/library/digital-resources` | Search digital e-books, model papers & video atlas | All Users |
| `POST` | `/api/v1/library/digital-resources/:id/access` | Log digital resource view or download | Authenticated Users |
| `GET` | `/api/v1/library/inventory/sessions` | List physical stock audit sessions | Librarian / Admin |
| `POST` | `/api/v1/library/inventory/sessions` | Initialize stock verification session | Librarian / Admin |
| `POST` | `/api/v1/library/inventory/sessions/:id/scan`| Scan book barcode during physical shelf audit | Librarian / Auditor |
| `POST` | `/api/v1/library/inventory/sessions/:id/complete`| Reconcile audit and compute discrepancies | Chief Librarian |
| `GET` | `/api/v1/library/student/overview` | Student library dashboard, loans, reservations, fines | Student Portal |
| `GET` | `/api/v1/library/faculty/overview` | Faculty academic research loans & suggestion tracker | Faculty Portal |

---

## 5. Automated Verification Results

Executed via `node scripts/test-library-module.js` and full monorepo suite `npm test`:

```
================================================================================
  College Library Management System Test Suite — Module 12
================================================================================

[Test Group 1] Library Locations & Multi-Collection Management (5/5 PASS)
[Test Group 2] Categories, Authors & Publishers Master (4/4 PASS)
[Test Group 3] Book Catalogue Master & Accession Rules (6/6 PASS)
[Test Group 4] Physical Book Copies, Barcode/QR & Accession Numbers (5/5 PASS)
[Test Group 5] Library Membership Integration & Eligibility (5/5 PASS)
[Test Group 6] Configurable Circulation Borrowing Policies (5/5 PASS)
[Test Group 7] Book Issue Workflow, Double-Issue Prevention & Receipts (7/7 PASS)
[Test Group 8] Book Return Workflow, Condition Inspection & Fines (7/7 PASS)
[Test Group 9] Book Renewal Workflow & Validation (5/5 PASS)
[Test Group 10] Book Reservations & Waitlist Priority Ordering (4/4 PASS)
[Test Group 11] Fine Assessment, Payment Recording & Waiver Approvals (7/7 PASS)
[Test Group 12] Lost, Damaged & Missing Resource Incident Management (3/3 PASS)
[Test Group 13] Acquisition Requests & Purchase Receiving (6/6 PASS)
[Test Group 14] Periodicals, Academic Journals & Magazines (3/3 PASS)
[Test Group 15] Digital Library, E-Books & Access Logs (3/3 PASS)
[Test Group 16] Inventory Verification & Stock Auditing (3/3 PASS)
[Test Group 17] Library Dashboard Analytics & Portal Overviews (8/8 PASS)

================================================================================
  Tests Passed: 86 | Tests Failed: 0
================================================================================
```

Total monorepo tests passing: **829 tests passing** across 17 test suites!
Client production build: `dist/assets/LibraryManagementPage-BOUs9T9h.js` (69.39 kB) compiled cleanly in 9.21s with zero errors.
