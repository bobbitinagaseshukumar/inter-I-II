# Development Setup & Local Environment Guide

This guide details the complete local environment prerequisites, setup commands, and verification steps for developing the **College Management System** (`college-management-system`).

---

## 1. Prerequisites & System Requirements

- **Node.js**: `v18.0.0` or higher (Tested with `v24.13.0`)
- **npm**: `v9.0.0` or higher (Tested with `v11.6.2`)
- **Git**: `v2.40.0` or higher (Tested with `v2.53.0`)
- **IDE**: Visual Studio Code (or equivalent editor)
- **Database (Optional for Local Dev)**: Supabase PostgreSQL instance (Local development works out-of-the-box with graceful fallback when `DATABASE_URL` is empty).

---

## 2. Monorepo Repository Structure

The project is structured as a unified monorepo containing decoupled client and server applications:

```text
college-management-system/
├── client/           # React + Vite frontend SPA (Port 5173)
├── server/           # Node.js + Express REST API (Port 5000)
├── docs/             # Technical specifications & documentation
├── scripts/          # Health check & dev automation utilities
├── package.json      # Monorepo root scripts & dev orchestration
└── .env.example      # Master environment variable template
```

---

## 3. Step-by-Step Installation

### Step 1: Install Root, Server, and Client Dependencies
From the repository root:
```bash
# Install root orchestration tools (concurrently)
npm install

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### Step 2: Environment Configuration
Copy `.env.example` templates to `.env`:
```bash
# Server configuration
cp server/.env.example server/.env

# Client configuration
cp client/.env.example client/.env
```

---

## 4. Running the Development Environment

You can start both frontend and backend concurrently from the root directory or run them in separate terminal sessions:

### Option A: Run Both Services Concurrently (Root)
```bash
npm run dev
```
- Frontend will open at: `http://localhost:5173`
- Backend API will start at: `http://localhost:5000/api/v1`
- Live Health Check: `http://localhost:5000/api/v1/health`

### Option B: Run Services Independently

**Terminal 1 (Backend Server):**
```bash
npm run dev:server
# or: cd server && npm run dev
```

**Terminal 2 (Frontend Client):**
```bash
npm run dev:client
# or: cd client && npm run dev
```

---

## 5. Available Root Commands

| Command | Description |
|---|---|
| `npm run dev` | Starts both backend server and frontend client concurrently |
| `npm run dev:client` | Starts only the Vite React frontend development server |
| `npm run dev:server` | Starts only the Express Node.js backend development server |
| `npm run build` | Builds both backend and frontend applications for production |
| `npm run build:client` | Builds Vite React frontend (`client/dist`) |
| `npm run test:health` | Runs automated Node health check script verifying API connectivity |
| `npm test` | Runs all automated test suites across the monorepo |
| `npm run lint` | Runs lint verification |
| `npm run db:migrate` | Runs pending PostgreSQL database migrations |
| `npm run db:status` | Displays PostgreSQL migration status |
| `npm run db:seed` | Seeds database default records (safely guarded in production) |

---

## 6. Troubleshooting Common Issues

### Issue: Port 5000 or 5173 in use
- Change the `PORT` in `server/.env` or specify `--port 5174` in `client/vite.config.js`.

### Issue: CORS origin blocked
- Ensure `CORS_ORIGIN` in `server/.env` includes `http://localhost:5173`.

### Issue: Database connection pending
- The backend features a resilient database layer (`server/src/database/index.js`). When `DATABASE_URL` is omitted, the API runs in standalone development mode and reports `connected: false` cleanly without crashing the server.
