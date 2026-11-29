# MODULE 03: STUDENT MARKS ENTRY & ACADEMIC PERFORMANCE SYSTEM
## Technical Documentation & Architecture Reference

### Overview
The **Student Marks Entry and Academic Performance Management System** is an enterprise-grade academic evaluation engine supporting custom assessment patterns across college departments (MPC, BiPC, CEC for 1st and 2nd Years). It handles individual and bulk faculty marks entry, strict marks validation (negative, decimal, max marks, absence status separation), configurable grading scales, multi-stage approval governance (Draft $\rightarrow$ Submitted $\rightarrow$ Verified $\rightarrow$ Approved $\rightarrow$ Published), student/parent result transcripts, official collegiate report cards, and validated spreadsheet imports.

---

### 1. Database Architecture & Migrations

**Migration File**: `server/src/database/migrations/004_marks_management_schema.sql`

#### Core Tables:
1. **`assessment_configs`**:
   - Curriculum assessment patterns per subject (`maximum_marks`, `minimum_passing_marks`, `weightage`, `is_compulsory`, `allow_decimal`, `allow_negative`).
2. **`assessment_sessions`**:
   - Specific examination/evaluation instances for student cohorts (`academic_year_id`, `branch_id`, `year_id`, `section_id`, `subject_id`, `status`).
   - Lifecycle: `draft`, `submitted`, `verified`, `approved`, `published`, `locked`.
3. **`student_marks`**:
   - Composite unique on `(assessment_session_id, student_id)`.
   - Distinct separation between numerical score (`marks_obtained`) and academic status (`marks_status`: `present`, `absent`, `medical_exemption`, `official_exemption`, `withheld`).
4. **`marks_submissions`**:
   - Tracks faculty submission and verifier reviews (`submitted_by`, `verification_status`, `verified_by`, `verification_remarks`).
5. **`marks_correction_requests`**:
   - Formal re-evaluation inquiry workflow preserving `old_marks`, `requested_marks`, evaluator reasons, and review actions.
6. **`grade_scales`**:
   - Institutional percentage ranges, letter grades (`A+` to `F`), grade points ($10.0$ to $0.0$), and pass/fail thresholds.
7. **`result_publications`**:
   - Controlled publication logs tracking versioning, timestamps, and authorized publishers.
8. **`result_snapshots`**:
   - Materialized performance summaries for high-speed student transcript and parent portal queries.
9. **`marks_audit_logs`**:
   - Immutable JSONB change history capturing previous and updated values with authorizing IDs and timestamps.
10. **`marks_import_jobs`**:
    - Audit records for bulk spreadsheet import operations.

---

### 2. Grade Calculation & Result Rules

$$\text{Percentage } (\%) = \left( \frac{\text{Marks Obtained}}{\text{Configured Maximum Marks}} \right) \times 100$$

#### Institutional Grading Scale:
| Percentage Range | Grade | Grade Points | Standing | Pass/Fail |
|:---|:---:|:---:|:---|:---:|
| $90.00\% - 100.00\%$ | **A+** | $10.0$ | Outstanding | Pass |
| $80.00\% - 89.99\%$ | **A** | $9.0$ | Excellent | Pass |
| $70.00\% - 79.99\%$ | **B+** | $8.0$ | Very Good | Pass |
| $60.00\% - 69.99\%$ | **B** | $7.0$ | Good | Pass |
| $50.00\% - 59.99\%$ | **C** | $6.0$ | Average | Pass |
| $35.00\% - 49.99\%$ | **D** | $5.0$ | Pass | Pass |
| $< 35.00\%$ | **F** | $0.0$ | Fail | Fail |

- **Absence Isolation**: Absences do not store an arbitrary zero; they are isolated as `marks_status: 'absent'`, enabling transparent makeup examinations without corrupting statistics.

---

### 3. REST API Endpoints Catalog

Mounted at `/api/v1/marks`:

| Method | Endpoint | Description | Access |
|:---|:---|:---|:---|
| `GET` | `/configs` | Get assessment patterns filtered by stream & year | Authenticated |
| `POST` | `/configs` | Create a new assessment pattern | Admin / Head |
| `GET` | `/sessions` | List assessment sessions | Authenticated |
| `GET` | `/sessions/:id` | Fetch cohort roster with current marks & statistics | Faculty / Admin |
| `POST` | `/sessions/:id/bulk` | Batch save marks (draft or submission) | Faculty |
| `POST` | `/sessions/:id/submit` | Submit marks for departmental verification | Faculty |
| `POST` | `/sessions/:id/verify` | Verify or reject submitted marks | Verifier / Admin |
| `POST` | `/sessions/:id/approve` | Final administrative approval | Examination Head |
| `POST` | `/sessions/:id/publish` | Publish results to student/parent portals & lock session | Principal |
| `POST` | `/corrections` | File marks correction inquiry with justification | Faculty / Staff |
| `GET` | `/corrections` | List marks correction inquiries | Staff / Admin |
| `PATCH` | `/corrections/:id/review` | Approve or reject correction with audit logging | Department Head |
| `GET` | `/student/:studentId` | Full student transcript (published results only) | Student / Admin |
| `GET` | `/parent/:studentId` | Linked child academic transcript (403 security guard) | Linked Guardian |
| `GET` | `/report-cards/:studentId` | Official academic transcript & progress report card | Authenticated |
| `GET` | `/analytics/overview` | Cohort performance metrics & pass rate statistics | Principal / Admin |
| `GET` | `/excel/template` | Download assessment marks template | Faculty / Admin |
| `POST` | `/excel/validate` | Validate uploaded Excel spreadsheet rows & rolls | Faculty / Admin |

---

### 4. Interactive User Interface

**Component**: `client/src/pages/marks/MarksManagementPage.jsx`
- **Tab 1: Faculty Marks Entry**: Roster table with marks input, live max marks validation, status selectors (`Present`, `Absent`, `Medical Exemption`, `Official Exemption`), live Pass/Fail indicator, "Save Draft" & "Submit" actions.
- **Tab 2: Verification & Approval**: Administrative pipeline managing session transitions from Draft $\rightarrow$ Submitted $\rightarrow$ Verified $\rightarrow$ Approved $\rightarrow$ Published.
- **Tab 3: Student & Parent Transcript**: Overall percentage, Grade, subject marks breakdown table, and pass/fail standing.
- **Tab 4: Official Report Card Generator**: Printable official progress report with collegiate insignia, student particulars, course breakdown, and signature placeholders.
- **Tab 5: Performance Analytics**: Class average, highest score, lowest score, pass percentage, and grade distribution.
- **Tab 6: Excel Import / Export**: Interactive validator parsing student rolls, detecting duplicates, and explaining row-level errors prior to commit.

---

### 5. Automated Verification & Testing

**Test Suite**: `scripts/test-marks-module.js`
- **53 specialized tests** verifying:
  1. Database migration schema integrity across all 10 tables.
  2. Marks validation rules (exceeding score, negative score, decimal check, absence status separation).
  3. Grade calculation engine across all percentage tiers ($A+$ to $F$).
  4. Assessment configuration lifecycle and constraints.
  5. Faculty batch marks entry, draft saving, and cohort retrieval.
  6. Governance workflow (Submit $\rightarrow$ Verify $\rightarrow$ Approve $\rightarrow$ Publish & Lock).
  7. Marks corrections with immutable audit logging.
  8. Student & Parent access control (403 for unauthorized parent).
  9. Official Report Card generator.
  10. Excel import validation engine.
  11. Frontend route registration and Vite production bundle generation.

**Result**: **53 / 53 Tests Passing Cleanly.**
**Total Monorepo Tests**: **448 / 448 Tests Passing Cleanly.**
