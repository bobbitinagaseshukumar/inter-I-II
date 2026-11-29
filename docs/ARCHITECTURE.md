# System Architecture & Technical Specifications

## 1. High-Level Architectural Flow

```
[ Client Layer - React / Vite SPA ]
               │
               ▼  (HTTPS / REST APIs via Axios with Request ID)
[ Reverse Proxy & API Gateway - Render ]
               │
               ▼
[ Express.js REST API Layer (Node.js) ]
   ├── Middleware Pipeline (Ordered):
   │   1. Security Headers (Helmet: HSTS, noSniff, frameguard)
   │   2. CORS Whitelist & Preflight Options Caching
   │   3. Request ID Injection (UUID / Sanitized X-Request-Id)
   │   4. Structured Request Logging (Correlated with Request ID)
   │   5. Response Compression
   │   6. Request Body Parsers (Strict 2MB limit for JSON & URL-encoded)
   │   7. Cookie Parser (Signed cookies)
   │   8. Rate Limiters (apiLimiter / healthLimiter)
   │   9. Versioned API Router (/api/v1)
   │   10. 404 Route Not Found Handler
   │   11. Centralized Error Handler (Standardized Error Envelope)
   │
   ├── Controllers: Request/Response orchestration via asyncHandler
   ├── Services: Business logic, health evaluation, workflow orchestration
   └── Data Access Layer: pg Connection Pool / Supabase Client
               │
               ▼  (TLS Encrypted Connection Pool)
[ Database Layer - Supabase PostgreSQL ]
   ├── 50 Relational Tables
   ├── Foreign Keys, Constraints, B-Tree Indexes
   └── Row Level & Application Role Security
```

## 2. Directory Layout

### Frontend (`client/`)
```
client/
├── public/
├── src/
│   ├── assets/             # SVGs, brand assets, icons
│   ├── components/         # Reusable UI primitives
│   │   ├── common/         # Button, Loader, ErrorMessage, EmptyState, StatusBadge, Card, PageHeading, Container
│   │   ├── ui/             # Future UI widgets
│   │   └── layout/         # Layout components
│   ├── layouts/            # DevelopmentLayout, AuthLayout, PublicLayout, DashboardLayout
│   ├── pages/              # Lazy-loaded page components organized by domain
│   │   ├── development/    # DevelopmentScreen.jsx (System monitor)
│   │   ├── auth/           # LoginPage.jsx
│   │   └── [domain]/       # Student, Parent, Faculty, Principal, Admin, Accountant, Admission
│   ├── routes/             # routePaths.js, routeConfig.js, RouteErrorBoundary.jsx, NotFoundPage.jsx, index.jsx
│   ├── hooks/              # useApi, useHealthCheck, useResponsive
│   ├── services/           # apiClient, apiEndpoints, apiError, healthService
│   ├── context/            # AuthContext
│   ├── utils/              # Formatting & date helpers
│   ├── constants/          # Role enums, routes, navigation config
│   ├── config/             # appConfig.js, environment.js
│   ├── styles/             # variables.css, reset.css, utilities.css, global.css, index.css
│   ├── App.jsx             # Main router provider with Error Boundary
│   └── main.jsx            # React root entrypoint
├── vercel.json             # Vercel SPA rewrites & security headers
├── tailwind.config.js      # Custom theme, tokens, responsive breakpoints
└── vite.config.js          # Vite build config with path aliases
```

### Backend (`server/`)
```
server/
├── src/
│   ├── config/             # env.js, appConfig.js, cors.js, security.js, roles.js
│   ├── controllers/        # healthController, authController, branchController, settingsController
│   ├── database/           # connection.js, health.js, index.js
│   │   └── migrations/     # 001_initial_schema.sql (50 Relational tables)
│   ├── middleware/         # securityHeaders, cors, requestId, requestLogger, rateLimiter, notFound, errorHandler
│   ├── routes/             # index.js, healthRoutes.js, authRoutes.js, branchRoutes.js, settingsRoutes.js
│   ├── services/           # health.service.js, business logic modules
│   ├── repositories/       # Data access abstractions
│   ├── validators/         # Zod input validation schemas
│   ├── utils/              # ApiResponse.js, ApiError.js, asyncHandler.js, logger.js, helpers.js
│   ├── integrations/       # Razorpay, Brevo, Supabase storage wrappers
│   ├── jobs/               # Scheduled tasks
│   ├── app.js              # Express app pipeline initialization
│   └── server.js           # Server bootstrap, environment validation & graceful shutdown
├── tests/                  # backend.test.js (Automated suite)
├── render.yaml             # Render infrastructure-as-code deployment definition
└── package.json
```

## 3. Communication Standards

### Standard Success Response Envelope
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Request completed successfully",
  "data": {},
  "meta": null,
  "requestId": "2e0be427-dd8d-47e4-98d8-41f5f2c092cf"
}
```

### Standard Error Response Envelope
```json
{
  "success": false,
  "message": "Resource not found",
  "error": {
    "code": "NOT_FOUND",
    "details": null
  },
  "requestId": "2e0be427-dd8d-47e4-98d8-41f5f2c092cf"
}
```

## 4. Structured Logging & Sanitization
All logs are tagged with:
- `timestamp`: ISO-8601 UTC timestamp
- `level`: `DEBUG`, `INFO`, `WARN`, `ERROR`
- `requestId`: Correlated client or server request ID
- Automated redaction of sensitive keys (`password`, `token`, `secret`, `cookie`, `authorization`, `aadhaar`)
