# User Roles and Authorization Matrix

## 1. System Role Hierarchy
1. **SUPER_ADMIN**: Complete platform ownership, server settings, disaster recovery.
2. **PRINCIPAL**: Chief Executive Academic Officer with centralized operational authority over all college modules.
3. **ADMIN_STAFF**: Operational registrar tasks (admissions, enrollments, master data).
4. **ACCOUNTANT**: Financial management, fee collections, Razorpay reconciliation, receipts.
5. **ADMISSION_STAFF**: Document verification, applicant reviews, and enrollment workflows.
6. **FACULTY**: Academic management strictly restricted to assigned branches, sections, and subjects.
7. **STUDENT**: Personal portal for attendance, marks, fees, homework, online classes, and grievances.
8. **PARENT**: Dedicated portal for linked children, monitoring attendance, marks, homework, and fee payments.

## 2. Granular Permissions Matrix

| Module / Action | Principal / Super Admin | Admin Staff | Accountant | Admission Staff | Faculty | Student | Parent |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Manage College Settings** | Full | Read | None | None | None | None | None |
| **Manage Branches & Structure**| Full | Edit | None | None | Read | Read | Read |
| **User Account Management** | Full | Create/Edit| None | None | None | None | None |
| **Student Profiles** | Full | Full | Read | Read | Assigned | Own | Linked |
| **Mark Attendance** | Full | None | None | None | Assigned | None | None |
| **View Attendance** | Full | Read | None | None | Assigned | Own | Linked |
| **Enter / Modify Marks** | Full | None | None | None | Assigned | None | None |
| **View Published Marks** | Full | Read | None | None | Assigned | Own | Linked |
| **Fee Structures & Ledger** | Full | Read | Full | None | None | Own | Linked |
| **Collect / Verify Payments** | Full | None | Full | Verify Adm | None | Pay Own | Pay Linked|
| **Admission Applications** | Approve/Reject | Review | None | Verify/Review| None | Apply | Apply |
| **Post Announcements** | Full | Full | None | None | Assigned | Read | Read |
| **Respond to Complaints** | Full | Assigned | None | None | None | Submit | Submit |
| **Timetable & Homework** | Full | Edit | None | None | Create Assigned| View | View |
| **Audit Logs** | Full | None | None | None | None | None | None |

## 3. Enforcement Policy
- **Never trust client assertions**: Every request must carry a valid JWT in the `Authorization: Bearer <token>` header or authenticated HTTP-only cookie.
- **Backend Role Check**: The `authorizeRole(roles...)` middleware validates role access before controllers run.
- **Resource Ownership Verification**: Students can only access their own student ID; parents can only access child IDs present in their `parent_student_links` table records.
