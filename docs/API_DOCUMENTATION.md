# REST API Specification (Version 1)

Base URL: `/api/v1`

## Common Status Codes
- `200 OK`: Request succeeded.
- `201 Created`: Resource successfully created.
- `400 Bad Request`: Validation failure or malformed payload.
- `401 Unauthorized`: Missing or invalid authentication token.
- `403 Forbidden`: Insufficient role permissions for the resource.
- `404 Not Found`: Resource does not exist.
- `409 Conflict`: Unique constraint violation (e.g., duplicate email/roll number).
- `429 Too Many Requests`: Rate limit exceeded.
- `500 Internal Server Error`: Server error handled cleanly with tracking ID.

## Core API Endpoint Groups

### 1. Health & System
- `GET /api/v1/health` - Ping server health, database connectivity status, memory, and uptime.
- `GET /api/v1/settings/public` - Fetch public college branding, active academic year, and contact details.

### 2. Authentication & Session (`/api/v1/auth`)
- `POST /api/v1/auth/login` - Authenticate user credentials, return JWT access token and HTTP-only cookie.
- `POST /api/v1/auth/refresh` - Refresh access token using secure refresh token.
- `POST /api/v1/auth/logout` - Invalidate current session.
- `POST /api/v1/auth/logout-all` - Invalidate all active refresh tokens for the user account.
- `GET /api/v1/auth/me` - Retrieve current logged-in user context and role permissions.
- `POST /api/v1/auth/forgot-password` - Request password reset link.
- `POST /api/v1/auth/reset-password` - Reset password with verified token.

### 3. Users & Administration (`/api/v1/users`, `/api/v1/admin`)
- `GET /api/v1/users` - Paginated user list with role and search filters.
- `POST /api/v1/users` - Create user profile with role assignment (Admin/Principal only).
- `GET /api/v1/admin/stats` - Principal dashboard high-level KPIs.
- `GET /api/v1/admin/audit-logs` - Audit trail of critical system actions.

### 4. Academic Structure (`/api/v1/branches`, `/api/v1/academic-years`, `/api/v1/subjects`)
- `GET /api/v1/branches` - List all branches (MPC, BiPC, MA, custom).
- `POST /api/v1/branches` - Add new branch.
- `PUT /api/v1/branches/:id` - Update branch details or deactivate.
- `GET /api/v1/academic-years` - List academic years.
- `POST /api/v1/academic-years` - Configure new academic year.
- `GET /api/v1/subjects` - List subjects with branch/year filters.

### 5. Students & Academics
- `GET /api/v1/students` - Paginated student directory with branch/year/section filters.
- `GET /api/v1/students/:id/profile` - Detailed student profile.
- `GET /api/v1/attendance` - Query attendance records by student, branch, or date.
- `POST /api/v1/attendance` - Record daily or subject attendance (Faculty/Admin).
- `GET /api/v1/marks` - Query marks and examination results.
- `POST /api/v1/marks` - Submit or update student examination marks.

### 6. Fees & Online Payments
- `GET /api/v1/fees/my-fees` - Retrieve fee dues and payment history for authenticated student/parent.
- `POST /api/v1/payments/create-order` - Create server-side Razorpay order.
- `POST /api/v1/payments/verify` - Cryptographic signature verification and receipt generation.

### 7. Admissions, Communications & Timetable
- `POST /api/v1/admissions/apply` - Submit online admission application.
- `GET /api/v1/admissions` - Staff review queue for admission applications.
- `POST /api/v1/complaints` - File grievance.
- `GET /api/v1/announcements` - Public and role-specific announcements.
- `GET /api/v1/timetable` - Retrieve weekly timetable for class/faculty.
- `GET /api/v1/homework` - Fetch assigned homework.
- `GET /api/v1/classwork` - Fetch class lecture notes.
- `GET /api/v1/materials` - Access study resources and syllabus files.
