# MODULE 08: COMPLETE ACADEMIC STRUCTURE, BRANCH, CLASS, SECTION, SUBJECT & FACULTY ASSIGNMENT MANAGEMENT SYSTEM
## Technical Specification, Schema Architecture, REST APIs & Operations Guide

---

## 1. Module Overview & Executive Scope

The **Academic Structure & Configuration Management System** establishes the foundational institutional architecture of the College Management System. It acts as the single authoritative source of truth defining the college's operational hierarchy:

```
College
└── Academic Year (Active / Scheduled / Completed)
    └── Course / Program (Duration, Degree Level)
        └── Branch / Stream (MPC, BiPC, MA, CEC, Custom Streams)
            └── Study Year (1st Year, 2nd Year, ...)
                └── Section (Max Capacity, Classroom, Primary Class Teacher)
                    ├── Subjects (Theory, Practical, Credits, Weekly Hours)
                    ├── Curriculum Structures (Syllabus combinations)
                    ├── Subject-to-Class Allocations (Faculty Member, Periods)
                    └── Enrolled Students (Capacity Protected)
```

All other collegiate subsystems—including Attendance, Marks Entry, Examination Hall Tickets & Seating, Timetable Scheduling, Student Management, and Fee Accounting—consume this academic structure as their common relational foundation.

---

## 2. Database Schema Design (Supabase PostgreSQL)

Defined in migration `009_academic_structure_management_schema.sql`, adapting existing tables and introducing relational entities:

### 2.1 Reused and Extended Master Tables
- **`academic_years`**: Extended with `code VARCHAR(50)`, `status VARCHAR(50) DEFAULT 'active'`, and `terms JSONB`. Enforces non-overlapping active academic cycles.
- **`courses`**: Master course table (`id`, `code`, `name`, `description`, `duration_years`, `degree_level`, `is_active`). Seeded with the 2-Year Intermediate Program.
- **`branches`**: Extended with `course_id INT REFERENCES courses(id)`, `coordinator_id UUID REFERENCES users(id)`, and `duration_years INT DEFAULT 2`.
- **`sections`**: Extended with `code VARCHAR(50)`, `class_teacher_id UUID REFERENCES users(id)`, and `status VARCHAR(50)`.
- **`classrooms`**: Extended with `room_type VARCHAR(50) DEFAULT 'Classroom'` and `equipment TEXT`.
- **`subjects`**: Extended with `category_id`, `credits`, `weekly_hours`, `theory_hours`, `practical_hours`, `internal_marks`, `external_marks`, and `syllabus_url`.

### 2.2 New Module 08 Relational Entities
1. **`subject_categories`**: Core, Practical/Lab, Language, Elective classification.
2. **`curriculum_structures`**: Academic year + Course + Branch + Year syllabus definitions.
3. **`curriculum_subjects`**: Links subjects into a curriculum structure with weekly periods and max marks.
4. **`subject_class_assignments`**: Specific section-to-subject-to-faculty allocations with weekly period workloads.
5. **`faculty_responsibilities`**: Primary class teacher, assistant teacher, and branch coordinator assignments.
6. **`academic_structure_change_requests`**: Controlled change management tracking proposed alterations and impact assessments (affected students, faculty, timetables).
7. **`academic_structure_change_history`**: Audit trail of applied structural modifications.
8. **`academic_configuration_audit_logs`**: System audit log capturing all structural configuration events.

---

## 3. REST API Endpoint Catalog

All routes mounted under `/api/v1/academics`:

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/academics/hierarchy` | Complete expandable/collapsible academic tree | Public / Staff |
| `GET` | `/api/v1/academics/reports/overview` | Institutional capacity and workload overview | Admin / Coordinator |
| `GET` | `/api/v1/academics/years` | List all academic years (draft, scheduled, active) | Staff / Admin |
| `POST` | `/api/v1/academics/years` | Schedule or create new academic year cycle | Admin |
| `POST` | `/api/v1/academics/years/:id/activate` | Activate academic year (enforces single active cycle) | Principal / Admin |
| `POST` | `/api/v1/academics/years/:id/close` | Formally close completed academic year | Principal / Admin |
| `GET` | `/api/v1/academics/courses` | List courses and collegiate programs | Staff / Admin |
| `POST` | `/api/v1/academics/courses` | Create new course program | Admin |
| `GET` | `/api/v1/academics/branches` | List branches (MPC, BiPC, MA, custom) | Staff / Admin |
| `POST` | `/api/v1/academics/branches` | Add custom academic branch with coordinator | Admin |
| `GET` | `/api/v1/academics/branches/:id` | Retrieve branch details with sections & subjects | Staff / Admin |
| `GET` | `/api/v1/academics/study-years` | List study year levels (1st Year, 2nd Year) | Staff / Admin |
| `POST` | `/api/v1/academics/study-years` | Add study year level | Admin |
| `GET` | `/api/v1/academics/sections` | List class sections with capacity meters | Staff / Admin |
| `POST` | `/api/v1/academics/sections` | Create new class section (prevents duplicate codes) | Admin |
| `POST` | `/api/v1/academics/sections/:id/students` | Place student in section (capacity enforced) | Admin |
| `GET` | `/api/v1/academics/subject-categories` | List subject classification categories | Staff / Admin |
| `GET` | `/api/v1/academics/subjects` | Query subjects master database | Staff / Admin |
| `POST` | `/api/v1/academics/subjects` | Add new subject to master catalog | Admin |
| `GET` | `/api/v1/academics/curriculums` | Query branch-specific curricula | Staff / Admin |
| `POST` | `/api/v1/academics/curriculums` | Create branch curriculum structure | Admin |
| `POST` | `/api/v1/academics/curriculums/:id/subjects`| Add subject to curriculum structure | Admin |
| `GET` | `/api/v1/academics/faculty-assignments` | List class-to-faculty teaching allocations | Staff / Faculty |
| `POST` | `/api/v1/academics/faculty-assignments` | Allocate faculty to class (24 periods cap enforced)| Admin |
| `POST` | `/api/v1/academics/faculty-responsibilities` | Assign class teacher or branch coordinator | Principal / Admin |
| `GET` | `/api/v1/academics/classrooms` | List classrooms, science labs and facilities | Staff / Admin |
| `POST` | `/api/v1/academics/classrooms` | Create new classroom or laboratory room | Admin |
| `GET` | `/api/v1/academics/audit-logs` | Retrieve structural configuration audit logs | Super Admin |

---

## 4. Frontend Portal Features & Architecture

Located at `client/src/pages/academics/AcademicManagementPage.jsx`:
- **Role Perspective Selector**: Instant toggle between Principal/Dean, Academic Coordinator, Branch Head, and Faculty View.
- **Executive Metrics Ribbon**: Real-time KPI summary (Active Year, Total Branches, Total Sections, Total Subjects, Capacity Utilization, Faculty Coverage Rate).
- **Tab 1 — Hierarchical Visual Tree Explorer**: Expandable/collapsible interactive node tree with nested Courses -> Branches -> Study Years -> Sections -> Subjects & assigned faculty.
- **Tab 2 — Academic Years**: Cycle management table with one-click activation and closing actions.
- **Tab 3 — Courses & Branches**: Stream configuration cards with coordinator assignments and intake quotas.
- **Tab 4 — Sections & Capacities**: Section management table with classroom assignments, class teachers, and live seat meters.
- **Tab 5 — Subjects & Curriculum**: Subject catalog with theory/practical tags, credit points, and weekly hours.
- **Tab 6 — Class & Faculty Allocations**: Matrix allocating teachers to sections and subjects with workload guardrails.
- **Tab 7 — Classrooms & Labs**: Facilities registry tracking room capacities, audio-visual equipment, and lab apparatus.

---

## 5. Security & Academic Integrity Guardrails

1. **Cycle Non-Overlap Guard**:
   - Only one academic year can be active simultaneously for active admissions and daily attendance.
   - Future cycles can be scheduled without altering current active student placements.
2. **Section Capacity Protection**:
   - Enforcing student placement caps at the section level (default 60 seats) preventing classroom overcrowding.
3. **Faculty Workload Limit (24 Periods Cap)**:
   - Allocating faculty to sections strictly validates total weekly workload against a 24-period cap.
4. **Cross-Branch Allocation Prevention**:
   - Subjects can only be assigned to classes belonging to branches where the subject is formally applicable.
5. **Primary Class Teacher Constraint**:
   - A section maintains exactly one primary class teacher at any given time.

---

## 6. Test Suite Execution & Verification

The automated test script `scripts/test-academic-module.js` runs **36 unit and integration test assertions** covering all 25 required institutional scenarios:
- Academic year creation, activation & overlap prevention: **PASS**
- Course & program master creation: **PASS**
- Branch creation, custom streams (CEC) & coordinator assignment: **PASS**
- Study years & duplicate section code prevention: **PASS**
- Subject master creation & category classification: **PASS**
- Branch-specific curriculum structure: **PASS**
- Class allocation, cross-branch prevention & 24-period workload cap: **PASS**
- Single primary class teacher enforcement: **PASS**
- Classroom creation & section capacity violation rejection: **PASS**
- Hierarchical academic tree generation & overview reports: **PASS**

**Monorepo Total Test Suite Status**: **743 / 743 Tests Passing Cleanly (100% Pass Rate)** across 18 test suites.
