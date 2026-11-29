# Enterprise Security Hardening & Implementation Guide

## 1. Authentication & Session Security
- **Bcrypt Password Hashing**: Passwords salted and hashed with a cost factor of 12.
- **JWT Architecture**:
  - Access Token: Short-lived (15 mins to 1 day configurable), payload contains `userId`, `email`, and `role`.
  - Refresh Token: Long-lived (7 days), stored hashed in database for revocation tracking.
  - Refresh rotation: New refresh token issued upon every token refresh cycle.
- **HTTP-Only Cookies**: Tokens passed via `SameSite: 'lax'`, `Secure: true` in production, eliminating XSS access to tokens.
- **Brute-Force Rate Limiting**: Dedicated rate limiting on login/auth routes (5 attempts per 15 minutes window) via `express-rate-limit`.

## 2. API & Network Hardening
- **Helmet**: Secures HTTP response headers (Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, Strict-Transport-Security).
- **CORS Configuration**: Restricts API calls strictly to approved origin (`Vercel` production domain or `localhost:5173` in local dev). No wildcard origins in production.
- **JSON Body Limiting**: Max payload limit set to `2mb` to prevent DoS attacks.
- **Data Validation & Sanitization**: Strict input schema validation on all POST/PUT endpoints.
- **SQL Injection Prevention**: 100% parameterized queries via PostgreSQL driver (`$1, $2, ...`), strictly forbidding dynamic string concatenation in SQL queries.

## 3. Role-Based Access Control (RBAC)
- All protected endpoints pass through `authenticateToken` followed by `authorizeRole([...allowedRoles])`.
- Context-level ownership checks prevent IDOR (Insecure Direct Object Reference) vulnerabilities (e.g. Student A querying Student B's marks).

## 4. Payment & Financial Integrity
- Backend-only order generation with Razorpay.
- Cryptographic HMAC-SHA256 signature verification on Razorpay callbacks before marking any fee record as paid.
- Database transactions (`BEGIN ... COMMIT`) ensure atomicity between payment recording, receipt generation, and fee balance deduction.

## 5. Audit Logging
- Every administrative change (role update, branch modification, fee structure edit, mark publishing) logs:
  - User ID
  - Target Entity & ID
  - Action taken
  - Timestamp
  - IP Address and User Agent
