# PostgreSQL Database Architecture & Operations Guide

## 1. Architectural Strategy & Supabase Integration

The College Management System uses **Supabase PostgreSQL** as its primary production relational database engine.

### Connection Architecture
- **Driver**: Native Node.js PostgreSQL client (`pg`) utilizing connection pooling (`pg.Pool`).
- **Connection Modes**:
  - **Transaction Pooler (Port 6543)**: Recommended for serverless and auto-scaling environments (Supabase PgBouncer/Supavisor).
  - **Direct Session (Port 5432)**: Used for long-lived sessions, DDL schema migrations, and local testing.
- **Connection Lifecycle Management**:
  - Connection pool singleton initialized in `server/src/database/pool.js`.
  - Idle timeout: 30,000ms (`DB_IDLE_TIMEOUT`).
  - Connection timeout: 10,000ms (`DB_CONNECTION_TIMEOUT`).
  - Max pool clients: 10 (`DB_POOL_MAX`).
  - SSL/TLS: Enabled by default (`rejectUnauthorized: false` for cloud database certificates).
  - Resilient Fallback: If `DATABASE_URL` is omitted, the backend runs in standalone development mode (`status: "not_configured"`, `connected: false`) without crashing.

---

## 2. Parameterized Queries & Injection Prevention

SQL injection vulnerabilities are completely eliminated by enforcing 100% parameterized queries.

```javascript
import { query } from './database/query.js';

// Parameterized query execution with automatic client check-out and return
const result = await query(
  'SELECT id, email, role_id FROM users WHERE email = $1 AND is_active = $2',
  [email, true]
);
```

- Direct string concatenation or template literal interpolation into SQL strings is strictly forbidden.
- Errors are logged with query structure and execution duration (query text and timing, never interpolating sensitive data).

---

## 3. ACID Transactions (`withTransaction`)

Multi-table write operations (such as student enrollment, fee payments, and admissions) execute within atomic, isolated transactions using `withTransaction`:

```javascript
import { withTransaction } from './database/transaction.js';

const paymentResult = await withTransaction(async (client) => {
  // Step 1: Update payment record
  const updateRes = await client.query(
    'UPDATE fee_payments SET status = $1, transaction_id = $2 WHERE id = $3 RETURNING *',
    ['completed', transactionId, paymentId]
  );

  // Step 2: Insert receipt
  const receiptRes = await client.query(
    'INSERT INTO fee_receipts (payment_id, receipt_number, amount) VALUES ($1, $2, $3) RETURNING *',
    [paymentId, receiptNumber, amount]
  );

  return { payment: updateRes.rows[0], receipt: receiptRes.rows[0] };
});
```

### Guarantees:
1. Automatically executes `BEGIN` before caller block.
2. Commits transaction (`COMMIT`) upon successful completion.
3. Automatically rolls back (`ROLLBACK`) on any uncaught exception.
4. Releases client back to connection pool in a guaranteed `finally` block, preventing connection starvation.

---

## 4. Migration & Schema Management System

All database structural changes are version-controlled using explicit numbered SQL migration files:

```text
server/src/database/migrations/
├── 000_schema_migrations_table.sql
└── 001_initial_schema.sql
```

### Migration Tracking Table (`_migrations`)
- Tracks executed migrations with cryptographic SHA-256 checksums to detect tampered migrations.
- Stores execution duration (`execution_time_ms`) and timestamp (`applied_at`).

### Operational Commands
```bash
# Apply pending migrations
npm run db:migrate

# Check migration status
npm run db:status

# Seed master database defaults (production-guarded)
npm run db:seed
```

---

## 5. Schema Reference & Entity Catalog

The complete relational schema comprises **50 tables** across the following domain groups:
1. **Identity & Access Management**: `roles`, `users`, `user_tokens`, `audit_logs`
2. **Academic Structure**: `college_settings`, `academic_years`, `years`, `branches`, `sections`, `classrooms`, `labs`, `departments`, `subjects`
3. **User Profiles**: `student_profiles`, `parent_profiles`, `faculty_profiles`, `parent_student_links`
4. **Attendance**: `attendance_sessions`, `student_attendance`, `faculty_attendance`
5. **Examinations & Marks**: `exam_types`, `exams`, `student_marks`, `hall_tickets`
6. **Financial Management**: `fee_categories`, `fee_structures`, `student_fee_dues`, `fee_payments`, `fee_receipts`
7. **Online Admissions**: `admission_applications`, `admission_documents`, `admission_status_history`
8. **Communication**: `complaints`, `complaint_replies`, `announcements`, `notifications`
9. **Curriculum**: `timetables`, `homework_assignments`, `homework_submissions`, `classwork_notes`, `study_materials`
10. **Events & Digital**: `events`, `reviews`, `online_meetings`, `gallery_albums`, `gallery_photos`

For exhaustive table definitions, foreign keys, and indexes, refer to [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).
