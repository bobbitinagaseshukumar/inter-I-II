# System Architecture & Technical Specifications

## 1. High-Level Architectural Flow

```
[ Client Layer - React / Vite SPA ]
               │
               ▼  (HTTPS / REST APIs via Axios)
[ Reverse Proxy & API Gateway - Render ]
               │
               ▼
[ Express.js REST API Layer (Node.js) ]
   ├── Middleware: Helmet, CORS, Rate Limit, Request Validator, Auth & Role Authorization
   ├── Controllers: Request/Response orchestration
   ├── Services: Business logic, payment verification, workflow orchestration
   └── Data Access Layer: pg Connection Pool / Supabase Client
               │
               ▼  (TLS Encrypted Connection Pool)
[ Database Layer - Supabase PostgreSQL ]
   ├── 45+ Relational Tables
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
│   │   ├── common/         # Buttons, inputs, badges, modals
│   │   ├── navigation/     # Header, Sidebar, MobileNav
│   │   ├── feedback/       # Skeletons, alerts, spinners, empty states
│   │   └── data/           # Responsive tables, stat cards, charts
│   ├── layouts/            # Public, Auth, Student, Parent, Faculty, Principal, Admin
│   ├── pages/              # Lazy-loaded page components organized by domain
│   ├── routes/             # AppRoutes, ProtectedRoute, RoleRoute
│   ├── hooks/              # Custom hooks (useAuth, useFetch, useDebounce, etc.)
│   ├── services/           # API integration modules (auth, student, attendance, etc.)
│   ├── api/                # Axios instance, interceptors, error handling
│   ├── context/            # AuthContext, ThemeContext, NotificationContext
│   ├── utils/              # Formatting, date helpers, storage
│   ├── constants/          # Role enums, routes, navigation config
│   ├── App.jsx             # Main router provider
│   └── main.jsx            # React root entrypoint
├── vercel.json             # Vercel SPA rewrites & security headers
├── tailwind.config.js      # Custom theme, tokens, responsive breakpoints
└── vite.config.js          # Vite build config with path aliases
```

### Backend (`server/`)
```
server/
├── src/
│   ├── config/             # Environment, db pool, cors, security constants
│   ├── controllers/        # Request handling, status codes, standard responses
│   ├── database/           # Connection pool, migration scripts, seeds
│   │   ├── migrations/     # Versioned SQL migration files
│   │   └── index.js        # PostgreSQL pool wrapper with query helpers
│   ├── middleware/         # Auth (JWT), role check, rate limiter, error handler, logger
│   ├── routes/             # v1 route definitions mapped to controllers
│   ├── services/           # Reusable domain business logic
│   ├── validators/         # Input validation schemas (Zod/custom)
│   ├── utils/              # ApiResponse, ApiError, logger, token generator
│   ├── integrations/       # Razorpay, Brevo, Supabase storage wrappers
│   ├── app.js              # Express app initialization
│   └── server.js           # Server bootstrap and graceful shutdown
├── render.yaml             # Render infrastructure-as-code deployment definition
└── package.json
```

## 3. Communication Standards
- **RESTful Endpoints**: Versioned under `/api/v1/*`
- **Standard Response Envelope**:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operation completed successfully",
    "data": {},
    "meta": { "page": 1, "limit": 20, "total": 100 }
  }
  ```
- **Standard Error Envelope**:
  ```json
  {
    "success": false,
    "statusCode": 400,
    "message": "Validation failed",
    "errors": []
  }
  ```
