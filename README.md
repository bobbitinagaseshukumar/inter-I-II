# College Management & Student Portal Website

An enterprise-ready, full-stack college management ecosystem engineered for 1st-year and 2nd-year academic institutions across configurable streams (MPC, BiPC, MA, and custom branches).

## Architecture Stack
- **Frontend**: React.js, Vite, Tailwind CSS, Lucide React, Axios, React Router DOM (Deployed to **Vercel**).
- **Backend**: Node.js, Express.js, JWT, Helmet, CORS, Rate-Limiter (Deployed to **Render**).
- **Database**: PostgreSQL hosted on **Supabase** (Relational design, 45+ tables, connection pooling).
- **Payments**: Razorpay Payment Gateway integration.
- **Emails**: Brevo Transactional Email API.

## Quick Start Guide

### 1. Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- Supabase account with a PostgreSQL instance

### 2. Environment Setup
Copy the environment variables:
```bash
# In project root
cp .env.example server/.env
cp client/.env.example client/.env
```

### 3. Database Migration
Apply the SQL migration file directly in your Supabase SQL editor or via psql:
```bash
server/src/database/migrations/001_initial_schema.sql
```

### 4. Running the Backend
```bash
cd server
npm install
npm run dev
```
Health API will be accessible at: `http://localhost:5000/api/v1/health`

### 5. Running the Frontend
```bash
cd client
npm install
npm run dev
```
Frontend will be running at: `http://localhost:5173`

## Documentation Index
- [Architecture & Tech Specs](docs/ARCHITECTURE.md)
- [Global Layout Architecture](docs/GLOBAL_LAYOUT_ARCHITECTURE.md)
- [Database Guide & Operations](docs/DATABASE_GUIDE.md)
- [Database Schema & Tables (50 Tables)](docs/DATABASE_SCHEMA.md)
- [REST API Architecture Guide](docs/API_GUIDE.md)
- [REST API Endpoint Directory](docs/API_DOCUMENTATION.md)
- [Local Development Setup](docs/DEVELOPMENT_SETUP.md)
- [User Roles & Permissions Matrix](docs/USER_ROLES_AND_PERMISSIONS.md)
- [Design System & UI Tokens](docs/DESIGN_SYSTEM.md)
- [Component Library Guide](docs/COMPONENT_LIBRARY.md)
- [Analytics & Chart Components](docs/ANALYTICS_COMPONENTS.md)
- [Global Search & Navigation Interactions](docs/SEARCH_NAVIGATION_INTERACTIONS.md)
- [Responsive Design Guidelines](docs/RESPONSIVE_DESIGN_GUIDELINES.md)
- [Motion Design System & Polish](docs/MOTION_DESIGN_SYSTEM.md)
- [Module 01: Timetable Management System](docs/MODULE_01_TIMETABLE_MANAGEMENT.md)
- [Module 02: Student Attendance Management System](docs/MODULE_02_STUDENT_ATTENDANCE.md)
- [Module 03: Student Marks Entry & Academic Performance System](docs/MODULE_03_MARKS_MANAGEMENT.md)
- [Module 04: Examination Management & Operations System](docs/MODULE_04_EXAMINATION_MANAGEMENT.md)
- [Module 05: College Fee Management, Online Payments & Receipts](docs/MODULE_05_FEE_MANAGEMENT.md)
- [Module 06: Online Admission, Application & Student Enrollment System](docs/MODULE_06_ONLINE_ADMISSION.md)
- [Module 07: Student, Parent & Guardian Information Management System](docs/MODULE_07_STUDENT_PARENT_MANAGEMENT.md)
- [Module 08: Academic Structure, Branch, Class, Section, Subject & Faculty Allocations](docs/MODULE_08_ACADEMIC_STRUCTURE.md)
- [Deployment Guide (Vercel & Render)](docs/DEPLOYMENT_GUIDE.md)
- [Security Hardening Guide](docs/SECURITY_GUIDE.md)
- [Project Progress & Roadmap](docs/PROJECT_PROGRESS.md)
- [Known Issues Log](docs/KNOWN_ISSUES.md)

# inter-I-II
