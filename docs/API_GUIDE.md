# REST API Architecture & Integration Guide

Base URL: `/api/v1`

---

## 1. Architectural Standards & Design Principles

The backend REST API follows industry-standard REST conventions, strict HTTP semantics, standard JSON response envelopes, and comprehensive request tracking.

### Key Principles:
- **Consistent Response Envelopes**: Every API endpoint (both success and error) returns a standardized envelope.
- **Request Tracing**: Every request is assigned a unique UUID `requestId` (correlated via `X-Request-Id` response header and inside the payload).
- **Graceful Error Handling**: Stack traces are never exposed in production. Error responses include human-readable messages and machine-readable error codes.
- **Security by Default**: Secured with Helmet security headers, CORS origin verification, rate-limiting, and compression.

---

## 2. Standard Response Envelopes

### Success Response Format (`ApiResponse.js`)
All successful HTTP 2xx responses adhere to this structure:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Resource retrieved successfully",
  "data": {
    "key": "value"
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  },
  "requestId": "41526694-5cec-4116-af2f-67ee07495663"
}
```

### Error Response Format (`ApiError.js`)
All HTTP 4xx and 5xx responses adhere to this structure:

```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resource was not found",
    "details": null
  },
  "requestId": "41526694-5cec-4116-af2f-67ee07495663"
}
```

---

## 3. Standard HTTP Status Codes

| Code | Label | Meaning |
|---|---|---|
| `200` | OK | Request succeeded, returns payload in `data` |
| `201` | Created | Resource successfully created |
| `400` | Bad Request | Validation error or malformed JSON payload |
| `401` | Unauthorized | Missing or expired JWT access token |
| `403` | Forbidden | Authenticated user lacks required role permissions |
| `404` | Not Found | Route or entity does not exist |
| `409` | Conflict | Duplicate record (e.g., unique email or admission number) |
| `422` | Unprocessable | Input validation failed (returns array of field errors in `details`) |
| `429` | Too Many Requests | Rate limit exceeded |
| `500` | Internal Error | Handled server exception correlated via `requestId` |

---

## 4. Security & Tracing Headers

| Header | Type | Description |
|---|---|---|
| `X-Request-Id` | Request / Response | Correlated request tracking UUID across logs and client |
| `X-Content-Type-Options` | Response | Hardened to `nosniff` |
| `X-Frame-Options` | Response | Hardened to `DENY` |
| `Access-Control-Allow-Origin` | Response | Whitelisted client origins only |
| `Access-Control-Allow-Credentials` | Response | `true` for HTTP-only cookies |

---

## 5. Endpoints Catalog (v1)

### System & Diagnostics
- `GET /api/v1/health` - Ping server status, uptime, memory, and database connection state.
- `GET /` - Redirects (302) to `/api/v1/health`.

### Authentication & Sessions (`/api/v1/auth`)
- `POST /api/v1/auth/login` - Authenticate with email/password, issues JWT tokens.
- `POST /api/v1/auth/refresh` - Refresh access token using secure refresh cookie.
- `POST /api/v1/auth/logout` - Invalidate current user session.
- `GET /api/v1/auth/me` - Retrieve authenticated user context and role permissions.
- `POST /api/v1/auth/forgot-password` - Request password reset email.
- `POST /api/v1/auth/reset-password` - Reset password with secure token.

### Academic & Student Operations
- `GET /api/v1/branches` - Query active branches (MPC, BiPC, MA, etc.).
- `GET /api/v1/students` - Query paginated student directory.
- `GET /api/v1/attendance` - Query attendance records.
- `GET /api/v1/marks` - Query examination results and marks.
- `GET /api/v1/fees/my-fees` - Retrieve fee dues and payment records.
- `POST /api/v1/admissions/apply` - Submit online admission application.
- `POST /api/v1/complaints` - File grievance to administration.
