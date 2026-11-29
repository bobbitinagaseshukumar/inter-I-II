# MODULE 02: COMPLETE STUDENT ATTENDANCE MANAGEMENT SYSTEM
## Technical Documentation & Architecture Reference

### Overview
The **Student Attendance Management System** provides comprehensive daily and period-wise attendance tracking, real-time faculty entry, automatic shortage monitoring, leave and correction workflows, parent alerts, and validated Excel import/export. It connects with the college's academic structure (MPC, BiPC, CEC for 1st and 2nd Years) and links with the previously established Timetable Management Module.

---

### 1. Database Architecture & Migrations

**Migration File**: `server/src/database/migrations/003_attendance_management_schema.sql`

#### Core Tables:
1. **`attendance_policies`**:
   - Institutional attendance thresholds (`minimum_percentage`: 75%, `warning_percentage`: 80%, `critical_percentage`: 65%).
   - Configurable rules: `count_approved_leaves_as_present`, `count_od_as_present`, `count_medical_leave_as_present`, `count_late_as_present_ratio`, `late_grace_minutes`.
2. **`attendance_sessions`** (Extended):
   - Direct link to `timetable_schedule_entries(id)` via `timetable_entry_id`.
   - `session_period`, `start_time`, `end_time`, `status` (`scheduled`, `in_progress`, `completed`, `cancelled`), `submitted_at`, `submitted_by`.
3. **`attendance_records`** (Extended):
   - Composite uniqueness on `(session_id, student_id)`.
   - Permitted statuses: `present`, `absent`, `late`, `half_day`, `on_leave`, `od`, `medical_leave`, `holiday`, `cancelled`.
   - `arrival_time`, `departure_time`, `marked_by`, `marked_at`.
4. **`student_leave_requests`**:
   - Leave types: `medical`, `personal`, `family_emergency`, `official_duty`, `other`.
   - Overlap prevention constraint and date validity check (`end_date >= start_date`).
   - Review workflow: `pending`, `approved`, `rejected`, `cancelled`.
5. **`attendance_correction_requests`**:
   - Student discrepancy reporting (`requested_status`, `previous_status`, `reason`, `proof_document_url`).
   - Resolution updates original record and triggers audit log.
6. **`attendance_audit_logs`**:
   - Immutable JSONB log tracking `previous_values`, `new_values`, `changed_by`, `reason`, and timestamp.
7. **`student_late_arrivals` & `student_early_departures`**:
   - Exact arrival/departure times, minutes late, escorted departure reasons, and authorizing staff.

---

### 2. Attendance Calculation Algorithm

$$\text{Attendance } \% = \left( \frac{\text{Eligible Attended Units}}{\text{Total Eligible Scheduled Sessions}} \right) \times 100$$

- **Exclusion Rule**: Holidays and Cancelled periods are excluded from both numerator and denominator.
- **Attendance Units**:
  - `present`: $1.0$ unit
  - `late`: Configured policy ratio (default $1.0$ or adjusted for chronic tardiness)
  - `half_day`: $0.5$ unit
  - `on_leave` / `medical_leave` / `od`: $1.0$ unit when policy flags are enabled
  - `absent`: $0.0$ unit
- **Shortage Classification**:
  - $\text{Percentage} < 65\% \implies$ `CRITICAL_SHORTAGE`
  - $65\% \le \text{Percentage} < 80\% \implies$ `WARNING_SHORTAGE`
  - $\text{Percentage} \ge 80\% \implies$ `NORMAL`

---

### 3. REST API Endpoints Catalog

Mounted at `/api/v1/attendance`:

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/policy` | Fetch active college attendance policy & thresholds |
| `PUT` | `/policy` | Update attendance policy rules (Admin) |
| `GET` | `/faculty/classes` | Get timetable classes assigned to logged-in faculty |
| `GET` | `/students/enrolled` | Fetch enrolled student roster by stream, year, and section |
| `POST` | `/sessions` | Submit class period attendance with batch student records |
| `GET` | `/sessions/:id` | Get attendance session details and student status list |
| `GET` | `/daily-overview` | Period-wise daily attendance schedule & status for a class |
| `GET` | `/student/:studentId` | Full student attendance profile, metrics, subject breakdown |
| `GET` | `/parent/:studentId` | Guardian-restricted child attendance & shortage alerts |
| `POST` | `/leaves` | Submit student leave application |
| `GET` | `/leaves` | List leave requests (filterable by student/status) |
| `PATCH` | `/leaves/:id/review` | Approve or reject student leave application |
| `POST` | `/corrections` | Submit attendance correction inquiry |
| `GET` | `/corrections` | List attendance corrections |
| `PATCH` | `/corrections/:id/review` | Approve/reject correction with automatic record update |
| `POST` | `/late-arrival` | Record student late arrival with arrival time & reason |
| `POST` | `/early-departure` | Record authorized early departure |
| `GET` | `/reports/shortage` | Generate cohort attendance shortage analysis |
| `GET` | `/excel/template` | Download standard Excel import template structure |
| `POST` | `/excel/validate` | Validate uploaded Excel spreadsheet rows & student rolls |

---

### 4. Interactive User Interface

**Component**: `client/src/pages/attendance/AttendanceManagementPage.jsx`
- **Tab 1: Faculty Attendance Entry**: Real-time roster, single-click status toggles, arrival time inputs, "Mark All Present" / "Mark All Absent" bulk actions, search by name/roll, live status counters.
- **Tab 2: Daily & Period Overview**: Period-by-period cards (Period 1 to 7) tracking status (`Completed` vs `Pending`), assigned faculty, time slot, and present/absent stats.
- **Tab 3: Student & Parent Profile**: Overall attendance percentage, KPI status pill (`NORMAL`, `WARNING`, `CRITICAL`), subject-wise attendance breakdown table, recent attendance calendar.
- **Tab 4: Shortage Monitoring**: Cohort analysis with threshold summary cards (Normal $\ge 80\%$, Warning $65-80\%$, Critical $<65\%$) and affected students table.
- **Tab 5: Leaves & Corrections**: Integrated review table for faculty and admins to approve/reject leave applications and review discrepancy corrections.
- **Tab 6: Excel Import / Export**: Interactive Excel validation preview highlighting invalid student IDs, duplicate rows, and invalid statuses before committing.

---

### 5. Automated Verification & Testing

**Test Suite**: `scripts/test-attendance-module.js`
- **41 specialized tests** covering all 18 real-world scenarios:
  1. Database migration integrity (tables, columns, indexes, constraints).
  2. Attendance percentage calculations and policy rule evaluations.
  3. Shortage classification boundaries.
  4. Faculty attendance submission and session recording.
  5. Student & Parent access control (403 for unauthorized parent).
  6. Leave request workflow, date validation, and duplicate overlap prevention (409).
  7. Attendance correction workflow and immutable audit log generation.
  8. Late arrival and early departure recording.
  9. Excel import validation engine.
  10. Frontend route registration and Vite production bundle generation.

**Result**: **41 / 41 Tests Passing Cleanly.**
**Total Monorepo Tests**: **385 / 385 Tests Passing Cleanly.**
