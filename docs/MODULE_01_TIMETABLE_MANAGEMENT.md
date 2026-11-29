# Module 01: Complete College Timetable Management System
## Architectural & Implementation Specification

This document details the architecture, PostgreSQL schema, conflict-detection algorithm, substitution workflows, and REST APIs for **Module 01: Timetable Management System**.

---

## 1. Module Overview & Multi-Stream Architecture

The Timetable module provides scheduling control across 1st-Year and 2nd-Year Intermediate streams (**MPC**, **BiPC**, **MA**, and configurable branches):

1. **Master Schedule Definitions (`timetable_configs`)**: Multi-week timetable configurations scoped to academic years and terms.
2. **Custom Period & Bell Timings (`timetable_periods`)**: Configurable period slots, morning breaks, and lunch intervals with day-specific overrides (e.g., Saturday half-days).
3. **Weekly Master Grid (`timetable_schedule_entries`)**: Declarative allocation of subject, faculty member, classroom, and laboratory.
4. **Automated Conflict Detection Engine**: Real-time server-side validation preventing double-booking before database persistence or publication.
5. **Non-Mutating Temporary Substitutions (`timetable_substitutions`)**: Replaces faculty members on specific dates without altering the master weekly timetable.
6. **Temporary Event Overrides (`timetable_overrides`)**: Handles examinations, guest lectures, sports days, and collegiate holidays.
7. **Versioned Publication Workflow (`timetable_publications`)**: Captures full JSON snapshots with status transitions (`draft` → `review` → `approved` → `published` → `archived`).

---

## 2. Automated Conflict Detection Algorithm

The server evaluates candidate entries in `server/src/services/timetable.service.js`:

```javascript
export function detectTimetableConflicts(candidateEntry, existingEntries) {
  // Evaluates:
  // 1. Time overlap: Math.max(startA, startB) < Math.min(endA, endB)
  // 2. Faculty double-booking (FACULTY_DOUBLE_BOOKED)
  // 3. Classroom double-booking (CLASSROOM_OCCUPIED)
  // 4. Student section conflict (SECTION_DOUBLE_BOOKED)
  // 5. Laboratory capacity conflict (LABORATORY_OCCUPIED)
}
```

---

## 3. Database Schema (Migration `002_timetable_management_schema.sql`)

- **`timetable_configs`**: Master timetable definition.
- **`timetable_periods`**: Individual period slots, break flags, and start/end bounds.
- **`timetable_schedule_entries`**: Allocated class entries with day of week (1–7), class type (`theory` / `practical`), and room keys.
- **`faculty_availability`**: Explicit unavailability and preference windows for faculty members.
- **`timetable_substitutions`**: Date-specific faculty substitution records.
- **`timetable_overrides`**: Date-specific schedule modifications.
- **`timetable_publications`**: Publication history, snapshots, and version counters.
- **`timetable_change_logs`**: Audit trail of administrative schedule modifications.

---

## 4. REST API Endpoint Directory

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/timetables/configs` | Retrieves active timetable configurations |
| `POST` | `/api/v1/timetables/configs` | Creates a new draft timetable configuration |
| `POST` | `/api/v1/timetables/configs/:id/publish` | Validates all entries and publishes timetable |
| `GET` | `/api/v1/timetables/periods` | Fetches daily periods and break definitions |
| `POST` | `/api/v1/timetables/periods` | Adds a custom period timing slot |
| `GET` | `/api/v1/timetables/entries` | Queries allocated class entries with filters |
| `POST` | `/api/v1/timetables/entries` | Allocates a class slot with conflict check |
| `POST` | `/api/v1/timetables/validate` | Dry-run conflict analysis endpoint |
| `GET` | `/api/v1/timetables/substitutions` | Lists date-specific faculty substitutions |
| `POST` | `/api/v1/timetables/substitutions` | Records an approved faculty substitution |
| `GET` | `/api/v1/timetables/my/faculty` | Retrieves authenticated faculty member's schedule |
| `GET` | `/api/v1/timetables/my/student` | Retrieves enrolled student's section schedule |

---

## 5. Frontend Interactive Page

- **Route**: [`/timetables`](file:///d:/kumar%20projects/inter%201%20&11%20website/client/src/pages/timetable/TimetableManagementPage.jsx)
- **Features**: Interactive weekly schedule grid, scope selector (Branch, Year, Section), real-time period slot allocation with conflict warnings, and temporary faculty substitution modal.
