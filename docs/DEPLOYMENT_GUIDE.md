# Production Deployment & Hosting Guide

This guide details the step-by-step production deployment pipeline for the College Management & Student Portal Website.

## 1. Architecture Summary
- **Frontend**: React + Vite SPA deployed on **Vercel**.
- **Backend**: Node.js + Express API deployed on **Render** (Web Service).
- **Database**: PostgreSQL hosted on **Supabase**.
- **Storage**: Object buckets on **Supabase Storage**.
- **Payments**: **Razorpay** Gateway.
- **Transactional Email**: **Brevo** (Sendinblue).

---

## 2. Supabase PostgreSQL Setup
1. Create a project at [supabase.com](https://supabase.com).
2. Note your database credentials:
   - Database Connection URI (Connection pooling port `6543` / Direct port `5432`)
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Navigate to the SQL Editor in Supabase Dashboard and run the complete initial migration script found in:
   `server/src/database/migrations/001_initial_schema.sql`
4. Confirm all 50 tables are created with proper indexes, constraints, and initial roles.

---

## 3. Render Backend Deployment
1. Create an account on [render.com](https://render.com).
2. Connect your GitHub repository containing this codebase.
3. Choose **New Web Service**:
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add Environment Variables in Render Dashboard:
   - `NODE_ENV`: `production`
   - `PORT`: `5000` (or leave default assigned by Render)
   - `API_PREFIX`: `/api/v1`
   - `DATABASE_URL`: `postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres`
   - `CORS_ORIGIN`: `https://your-frontend-app.vercel.app`
   - `JWT_SECRET`: Generate a secure 64-character random string
   - `JWT_REFRESH_SECRET`: Generate a secure 64-character random string
   - `RAZORPAY_KEY_ID`: Your production key
   - `RAZORPAY_KEY_SECRET`: Your production secret
   - `RAZORPAY_WEBHOOK_SECRET`: Your webhook secret
   - `BREVO_API_KEY`: Your Brevo key
5. Health Check Path:
   Set health check URL to: `/api/v1/health`
6. Deploy and verify health output at `https://your-backend.onrender.com/api/v1/health`.

---

## 4. Vercel Frontend Deployment
1. Create an account on [vercel.com](https://vercel.com).
2. Import the Git repository.
3. Configure Project Settings:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
4. Add Environment Variables:
   - `VITE_API_URL`: `https://your-backend.onrender.com/api/v1`
   - `VITE_APP_NAME`: `College Management & Student Portal`
5. Deploy. Vercel handles SSL, global CDN caching, and automatic SPA rewrites using `client/vercel.json`.
