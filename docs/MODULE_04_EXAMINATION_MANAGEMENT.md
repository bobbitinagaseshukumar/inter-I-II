# MODULE 04: EXAMINATION MANAGEMENT & OPERATIONS SYSTEM
## Technical Documentation & Architecture Reference

### Overview
The **Examination Management and Operations System** is a mission-critical collegiate evaluation infrastructure supporting end-to-end examination lifecycle management. It governs examination creation, isolated examination scheduling (distinct from weekly timetables), automatic cohort double-booking conflict detection, eligibility gatekeeping (attendance threshold, conduct, fee clearance verification), examination hall capacity management, automated seating plan generation with collision prevention (sequential, alternating, and randomized patterns), cryptographically verifiable hall tickets with SHA-256 tokens and QR simulation, invigilator duty allocation with overlap prevention, exam-day attendance sessions, booklet material tracking, and malpractice incident recording with administrative disciplinary adjudication.

---

### 1. Database Architecture & Migrations

**Migration File**: `server/src/database/migrations/005_examination_management_schema.sql`

#### Core Tables & Schema Specifications:
1. **`examinations`**:
   - Master examination metadata: `name`, `code`, `academic_year_id`, `exam_type` (`internal`, `midterm`, `terminal`, `practical`, `board_mock`), `start_date`, `end_date`, `registration_start_date`, `registration_end_date`, `instructions`, and lifecycle status (`draft`, `scheduled`, `registration_open`, `registration_closed`, `ongoing`, `completed`, `cancelled`).
2. **`examination_groups`**:
   - Target student cohort definitions mapping exams to specific branches, years, and sections.
3. **`examination_subjects`**:
   - Timetable slots for individual subject evaluations: `subject_id`, `exam_date`, `start_time`, `end_time`, `duration_minutes`, `exam_mode` (`theory`, `practical`), `max_marks`, `passing_marks`, and slot status.
4. **`examination_registrations`**:
   - Candidate enrolment registry tracking eligibility status (`eligible`, `ineligible`, `pending_review`), exemption flags, and approval metadata.
5. **`examination_eligibility_checks`**:
   - Audit trail of automated rule evaluations (attendance percentage threshold check, disciplinary conduct clearance, assessment prerequisite check).
6. **`examination_halls`**:
   - Physical examination centers and halls: `hall_name`, `hall_code`, `building`, `floor`, `bench_count`, `capacity`, `active_status`.
7. **`examination_hall_allocations`**:
   - Mapping between scheduled examination subjects and assigned halls with reserved seat counts.
8. **`examination_seating`**:
   - Micro-level seating allocations with coordinates: `hall_id`, `seat_number`, `row_number`, `column_number`, `student_id`, and `allocation_pattern` (`sequential`, `alternating`, `randomized`).
9. **`hall_tickets`**:
   - Official candidate admit cards storing `ticket_number`, issue timestamp, candidate details, timetable snapshot, assigned hall and seat numbers, and cryptographic SHA-256 `verification_token`.
10. **`examination_invigilators`**:
    - Faculty duty roster mapping faculty members to examination subjects and halls with `reporting_time`, `duty_status`, and collision detection.
11. **`examination_attendance_sessions` & `examination_attendance_records`**:
    - Exam-day attendance logging: `candidate_status` (`present`, `absent`, `expelled`), candidate signature verification, answer booklet serial numbers, and arrival timestamps.
12. **`examination_material_logs`**:
    - Tracking of physical question paper sealed packets, main answer booklets, and supplementary sheets.
13. **`examination_incidents`**:
    - Disciplinary malpractice and disturbance tracking: `incident_type`, candidate ID, invigilator statement, seized evidence description, and administrative adjudication (`warning`, `cancel_paper`, `expel_session`, `debar_academic_year`, `exonerate`).
14. **`examination_schedule_versions`**:
    - Full rescheduling audit trail capturing previous and updated timings with reason codes and author IDs.

---

### 2. Conflict Detection & Seating Engine

#### Timetable Double-Booking Validation:
- Validates that no student cohort (same branch and year) is assigned multiple examination subjects with overlapping time ranges on the same examination date:
$$\text{Overlap Condition: } \max(S_1, S_2) < \min(E_1, E_2) \quad \text{on } D_1 = D_2$$
- Validates that examination periods strictly respect valid time bounds ($Start < End$).

#### Automated Seating Matrix Generation:
- Evaluates total candidate headcount against aggregate capacity across selected halls.
- Implements collision-free assignment algorithms:
  - **Sequential**: Fill bench positions linearly row-by-row.
  - **Alternating**: Interleave candidate streams (e.g. MPC alongside BiPC or 1st Year alongside 2nd Year) to eliminate adjacent peer copying.
  - **Randomized**: Uniform shuffle across active hall desks with deterministic seed preservation.

#### Cryptographic Hall Ticket Verification:
$$\text{Token} = \text{SHA256}(\text{ticket\_number} + \text{student\_id} + \text{exam\_id} + \text{secret\_salt})$$
- Gate invigilators scan candidate admit cards with instant QR verification validating authenticity against stored cryptographic hashes without exposing student PII over untrusted networks.

---

### 3. REST API Endpoints Catalog

Mounted at `/api/v1/examinations`:

| Method | Endpoint | Description | Access |
|:---|:---|:---|:---|
| `GET` | `/` | List examinations with cohort and status filters | Authenticated |
| `GET` | `/:id` | Fetch detailed examination profile & timetable slots | Authenticated |
| `POST` | `/` | Create a new examination schedule | Exam Cell / Admin |
| `PATCH` | `/:id` | Update examination status or instructions | Exam Cell / Admin |
| `GET` | `/:id/slots` | List scheduled subject slots with conflict analysis | Authenticated |
| `POST` | `/:id/slots` | Schedule an examination subject slot with double-booking guard | Exam Cell |
| `GET` | `/:id/halls` | List available examination halls & capacities | Authenticated |
| `POST` | `/:id/seating/generate` | Run automated seating allocation engine | Exam Cell / Admin |
| `GET` | `/:id/seating` | Fetch generated seating matrix by hall | Faculty / Invigilator |
| `POST` | `/:id/hall-tickets/generate` | Batch generate cryptographically signed hall tickets | Exam Cell / Admin |
| `GET` | `/:id/hall-tickets/student/:studentId` | Fetch printable admit card with QR verification token | Student / Parent / Staff |
| `POST` | `/hall-tickets/verify-token` | Authenticate admit card QR code token at exam gate | Invigilator / Staff |
| `GET` | `/:id/invigilators` | Fetch invigilator duty roster and coverage stats | Exam Cell / Faculty |
| `POST` | `/:id/invigilators` | Assign faculty invigilation duty with conflict checks | Exam Cell |
| `POST` | `/:id/attendance` | Record exam-day candidate attendance and booklet IDs | Invigilator |
| `GET` | `/:id/incidents` | List malpractice and exam disruption reports | Exam Cell / Principal |
| `POST` | `/:id/incidents` | Report malpractice incident with seized evidence notes | Invigilator / Head |
| `PATCH` | `/:id/incidents/:incidentId/adjudicate` | Administrative disciplinary committee adjudication | Principal / Committee |

---

### 4. Frontend User Experience & Management Portal

Located at `/examinations` (`ExaminationManagementPage.jsx`):
- **Executive Metrics Ribbon**: Displays Total Exams, Active Schedules, Subject Slots, Registered Candidates, Examination Halls, and Open Disciplinary Incidents.
- **Tab 1: Examination Timetable**:
  - Chronological schedule breakdown with subject codes, exam modes, durations, and timings.
  - Interactive modal to schedule new slots with automated conflict alerts.
- **Tab 2: Halls & Seating Allocation**:
  - Live hall occupancy meters and capacity bars.
  - Interactive automated seating matrix generator with pattern selection (Sequential, Alternating, Randomized).
  - Detailed seat map preview with row/column coordinates.
- **Tab 3: Official Hall Ticket (Admit Card)**:
  - High-fidelity collegiate branded admit card format optimized for print and PDF generation.
  - Displays candidate photograph, roll number, registration details, assigned hall, and seat number.
  - Interactive QR scanner simulator testing cryptographic SHA-256 token verification in real time.
- **Tab 4: Invigilator Assignments**:
  - Duty roster matrix showing reporting times, assigned halls, and shift confirmation status.
  - Duty allocation modal with automated faculty collision checks.
- **Tab 5: Malpractice & Incidents**:
  - Incident intake form for logging unauthorized material, impersonation, or exam-room disturbances.
  - Disciplinary action adjudication buttons (`Issue Warning`, `Cancel Paper`, `Debar Candidate`, `Exonerate`).

---

### 5. Automated Verification & Quality Assurance

- **Test Suite**: `scripts/test-examination-module.js`
- **Results**: **47 / 47 Unit & Integration Tests Passing Cleanly**
  - Group 1: Database Migration Schema Verification (15 tables, indexes, constraints)
  - Group 2: Timetable Scheduling & Double-Booking Conflict Prevention
  - Group 3: Registration & Attendance Eligibility Engine
  - Group 4: Hall Capacity & Collision-Free Seating Matrix Allocation
  - Group 5: Cryptographic QR Hall Ticket Generation & Verification
  - Group 6: Invigilator Duty Allocation & Overlap Prevention
  - Group 7: Exam-Day Attendance, Answer Booklets & Disciplinary Adjudication
  - Group 8: REST API Routing & Controller Endpoints
  - Group 9: Frontend Architecture & Client Route Registration
  - Group 10: Production Client Bundle Verification (Vite build passed in 5.98s)
