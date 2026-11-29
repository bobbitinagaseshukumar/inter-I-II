# College Management & Student Portal Ecosystem — Project Overview

## 1. System Mission
The **College Management & Student Portal Website** is a modern, enterprise-grade educational technology ecosystem built for colleges with 1st-year and 2nd-year students across multiple configurable branches (e.g., MPC, BiPC, MA, and custom future streams).

This platform moves the college's operational, administrative, academic, financial, and communication workflows completely online.

## 2. Core Operational Pillars
1. **Principal & Central Admin Control**: Complete administrative sovereignty over college settings, users, academic programs, branches, faculty assignments, fee structures, admissions, and public website content.
2. **Student & Parent Portals**: Role-specific, real-time access to attendance, marks, homework, classwork, fee dues, instant Razorpay receipts, timetables, and academic notices. Parents have multi-child switching capability.
3. **Faculty Workspace**: Streamlined daily attendance marking, examination marks entry, homework/classwork assignment, study material distribution, and online class scheduling.
4. **Online Admissions**: End-to-end digital admission pipeline: branch selection, document uploads, staff review, Principal approval, automated student enrollment, and online admission fee collection.
5. **Secure Financial Accounting**: Multi-installment fee management, transaction auditing, Razorpay integration with cryptographic signature verification, reconciliation, and automated receipts.
6. **Communication & Grievances**: Two-way confidential complaint submission, Principal reply escalation, scheduled announcements, and real-time alerts.

## 3. Technology Matrix
| Layer | Technology | Deployment Platform |
|---|---|---|
| **Frontend UI** | React.js (v18+), Vite, Tailwind CSS, Lucide Icons, React Router DOM | Vercel |
| **Backend API** | Node.js, Express.js (REST v1), Helmet, CORS, Rate-Limiting | Render |
| **Database** | PostgreSQL (Relational schema, Connection pooling, Foreign Keys, Indexes) | Supabase |
| **File Storage** | Cloud Object Storage with access control metadata | Supabase Storage |
| **Payments** | Razorpay SDK (Order creation, webhook & signature verification) | Razorpay Gateway |
| **Transactional Email** | Brevo API | Brevo Cloud |

## 4. Current Status: Stage 01 (Foundation)
- Relational schema with 45+ tables, foreign keys, timestamps, indexes, and soft deletes.
- Scalable Express backend architecture (Config, Controllers, Middleware, Routes, Services, Validators, Database pool).
- Vite + React frontend architecture with design tokens, layout hierarchy, and API client.
- Vercel and Render deployment configurations.
- Comprehensive security and role-based access control baseline.
