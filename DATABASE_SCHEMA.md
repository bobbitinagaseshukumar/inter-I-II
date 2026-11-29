# PostgreSQL Database Schema & Relational Specifications

## 1. Schema Design Principles
- Relational integrity: Strict Foreign Key (`FK`) relationships with cascading controls (`ON DELETE RESTRICT` for financial and academic audits, `CASCADE` where child rows belong strictly to parent entities).
- Soft deletion: Academic records (students, attendance, marks, fees) use `is_deleted` and `deleted_at` to prevent irreversible record destruction.
- Auditing: All master tables contain `created_at` and `updated_at` (managed via triggers or server defaults).
- High-Performance Indexing: B-Tree indexes on search keys, foreign keys, filtering fields, and composite unique keys.

## 2. Master Entity Groups

### Group A: Identity & Access Management
1. `roles`: Core system roles (`super_admin`, `principal`, `admin_staff`, `faculty`, `student`, `parent`, `accountant`, `admission_staff`).
2. `users`: Master credentials table (`email`, `password_hash`, `role_id`, `is_active`, `last_login`).
3. `user_tokens`: Refresh tokens, device fingerprints, and revocation statuses.
4. `audit_logs`: Administrative actions log (`user_id`, `action`, `entity_type`, `entity_id`, `ip_address`, `metadata`).

### Group B: Academic Hierarchy & Structure
5. `academic_years`: E.g., `2025-2026`, `2026-2027` with `is_current` flag.
6. `years`: E.g., `1st Year`, `2nd Year` (extensible to 3rd/4th years).
7. `branches`: Configurable courses (`MPC`, `BiPC`, `MA`, custom streams).
8. `sections`: Sections linked to branch and year (`Section A`, `Section B`).
9. `classrooms`: Physical room mappings with capacity.
10. `labs`: Laboratory details, facilities, safety equipment, and photos.
11. `lab_incharges`: Mapping faculty as lab in-charges.
12. `departments`: Academic faculties/departments.
13. `subjects`: Curricular subjects, theory/practical flags, credit hours.

### Group C: User Profiles & Academic Associations
14. `student_profiles`: Student personal information, admission number, roll number, DOB, blood group, address, emergency contact.
15. `parent_profiles`: Parent/guardian personal data, occupation, annual income, phone.
16. `parent_student_links`: Many-to-many relationship supporting multi-child tracking and shared parentage.
17. `faculty_profiles`: Faculty details, designation, qualification, experience, photo.
18. `admin_profiles`: Admin staff details and designated module permissions.
19. `student_enrollments`: Mapping student to `academic_year`, `year`, `branch`, and `section`.
20. `faculty_assignments`: Mapping faculty to `branch`, `section`, and `subject`.
21. `student_subjects`: Enrolled subjects per student.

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

### Group G: Communication & Academic Content
37. `complaints`: Grievances submitted by students/parents, status tracking, confidentiality flags.
38. `complaint_replies`: Conversation history and Principal responses.
39. `announcements`: College-wide, branch-specific, or year-specific notices.
40. `events`: College events, dates, venue, registration links, and gallery.
41. `college_developments`: Updates on new infrastructure, labs, and achievements.
42. `timetable`: Master weekly timetable headers.
43. `timetable_entries`: Day of week, period timing, subject, faculty, classroom.
44. `homework`: Assignments created by faculty with deadlines and attachment links.
45. `classwork`: Daily lecture summaries and notes.
46. `study_materials`: Downloadable PDFs, slides, and syllabus sheets.
47. `online_classes`: Meeting schedules with Zoom/video conferencing links.
48. `notifications`: In-app notification queue for users.
49. `reviews`: Moderated public college reviews and star ratings.
50. `college_settings`: Global configuration (college name, branding, principal signature, Razorpay/email settings).
