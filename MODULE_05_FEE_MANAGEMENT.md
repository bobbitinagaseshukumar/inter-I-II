# MODULE 05: COLLEGE FEE MANAGEMENT, ONLINE PAYMENTS, ACCOUNTING & RECEIPTS
## Technical Documentation & Architecture Reference

### Overview
The **College Fee Management, Online Payments, Accounting, Receipts & Financial Reporting System** provides complete institutional financial control. It handles dynamic fee structure configurations (MPC, BiPC, MA, and custom streams for 1st & 2nd years), configurable fee heads (Tuition, Admission, Laboratory, Library, Examination, Transport, Hostel, IT, Sports), automated student fee accounts, multi-installment schedules (e.g. 40% / 30% / 30%), online Razorpay payment orders with HMAC SHA-256 signature verification, idempotent webhook processing, offline payment recording (cash, cheque, bank drafts, RTGS) with cashier-accountant dual-verification, official printable payment receipts, scholarships and concession approval workflows, refund request disbursements, overpayment credit balances, and an immutable general financial ledger.

---

### 1. Database Architecture & Migrations

**Migration File**: `server/src/database/migrations/006_fee_management_schema.sql`

#### Core Tables & Schema Specifications:
1. **`fee_heads`**:
   - Master catalog of institutional charges: `name`, `code`, `default_amount`, `is_mandatory`, `is_refundable`, `payment_frequency` (`annual`, `term`, `monthly`, `one_time`), and active status.
2. **`fee_structures`**:
   - Academic stream packages: `academic_year_id`, `branch_id`, `year_id`, `name`, `code`, `total_amount`, `installments_allowed`, `installment_plan_type`, `student_category` (`general`, `management`, `sports`), `admission_type` (`new`, `existing`, `all`).
3. **`fee_structure_items`**:
   - Maps fee structures to individual fee heads with specific amounts and optional flags.
4. **`student_fee_accounts`**:
   - Student balance ledger header: `student_id`, `academic_year_id`, `fee_structure_id`, `total_fee`, `scholarship_discount`, `concession_amount`, `net_payable`, `total_paid`, `balance_due`, `overdue_amount`, `credit_balance`, `status` (`unpaid`, `partially_paid`, `paid`).
5. **`student_fee_charges`**:
   - Itemized fee charges assigned to a student (tuition, lab, plus opt-in transport or hostel).
6. **`fee_installments`**:
   - Installment breakdown per student: `installment_number`, `installment_name`, `percentage`, `amount`, `due_date`, `paid_amount`, `balance_amount`, `status` (`pending`, `partially_paid`, `paid`, `overdue`), `grace_period_days`, `late_fee_amount`.
7. **`fee_installment_allocations`**:
   - Tracks specific payment allocations against installments.
8. **`fee_ledger_entries`**:
   - **Immutable chronological financial general ledger**: `student_fee_account_id`, `student_id`, `entry_type` (`fee_assigned`, `installment_created`, `payment_received`, `concession_applied`, `late_fee_applied`, `credit_allocated`, `refund_issued`), `debit`, `credit`, `running_balance`, `reference_id`, `description`, `created_by`, `created_at`.
9. **`scholarships`**:
   - Merit, government, staff-ward, and athletic scholarship definitions with percentage or fixed discount rules.
10. **`student_concessions` & `concession_approval_logs`**:
    - Concession requests with justification reasons, supporting document URLs, and administrative approval workflow (`pending`, `approved`, `rejected`).
11. **`payment_orders`**:
    - Online Razorpay orders tracking `razorpay_order_id`, `amount`, `currency`, `receipt_number`, and `status`.
12. **`payments`**:
    - Verified financial transaction records: `payment_order_id`, `razorpay_payment_id`, `razorpay_signature`, `payment_mode` (`online_razorpay`, `cash`, `upi`, `bank_transfer`, `cheque`, `demand_draft`), `amount`, `receipt_number`, `transaction_reference`, `verification_status` (`verified`, `pending_verification`, `rejected`, `reversed`), `verified_by`.
13. **`payment_receipts`**:
    - Official student admit/receipt vouchers storing unique `receipt_number`, payment ID, date, amount, mode, transaction reference, and immutable snapshot JSON.
14. **`offline_payment_submissions`**:
    - Cashier offline payment submission records with verification workflow by authorized accountants.
15. **`refund_requests` & `refund_transactions`**:
    - Refund claims (duplicate payment, excess deposit, cancelled admissions) with authorization and disbursement audit logs.
16. **`payment_webhook_events`**:
    - Idempotent payment webhook event logging with cryptographic signature checks.
17. **`fee_late_policies`**:
    - Configurable late fee rules: grace periods (7 days), fixed or percentage penalties, maximum penalty caps.

---

### 2. Core Business Logic Engines

**Backend Service**: `server/src/services/fee.service.js`

- **Safe Decimal Arithmetic (`toSafeDecimal`)**:
  - Eliminates JavaScript IEEE 754 floating-point inaccuracies ($0.1 + 0.2 \ne 0.30000000000000004$) by standardizing financial calculations to 2 decimal places:
    $$\text{SafeDecimal}(x) = \frac{\text{round}((x + \varepsilon) \times 100)}{100}$$
- **Razorpay Cryptographic Verification**:
  - Authenticates payment signatures using HMAC SHA-256:
    $$\text{Expected Signature} = \text{HMAC-SHA256}(\text{order\_id} + "|" + \text{payment\_id}, \text{key\_secret})$$
- **Idempotent Webhook Processing**:
  - Webhooks verify cryptographic signatures and record `event_id` in `payment_webhook_events`.
  - Duplicate events are detected and safely ignored with HTTP 200 responses to prevent multiple charges.
- **Overpayment & Credit Balance Accounting**:
  - When payment amount exceeds current installment balances, the excess is credited to `credit_balance` and automatically applied toward future term dues.
- **Cross-Module Examination Clearance**:
  - `getStudentFeeClearanceStatus(studentId)` evaluates student balance against overdue policies, returning non-blocking clearance by default unless strict exam blocks are institutionally enforced.
- **Cross-Module Admission Fee Hook**:
  - `createAdmissionFeeCharge(applicationData)` prepares admission payment processing for the future online admission module.

---

### 3. REST API Endpoints Catalog

**Mounted at `/api/v1/fees` and `/api/v1/payments`**:

| Method | Endpoint | Description | Access |
|:---|:---|:---|:---|
| `GET` | `/api/v1/fees/heads` | List active institutional fee heads | Authenticated |
| `POST` | `/api/v1/fees/heads` | Create custom fee head | Admin / Accountant |
| `GET` | `/api/v1/fees/structures` | List fee structures with branch & year filters | Authenticated |
| `POST` | `/api/v1/fees/structures` | Create new academic fee structure package | Admin / Principal |
| `GET` | `/api/v1/fees/structures/:id` | Fetch detailed fee structure with head breakdown | Authenticated |
| `GET` | `/api/v1/fees/students/:studentId` | Fetch student fee account balance & installments | Authenticated |
| `POST` | `/api/v1/fees/students/:studentId/assign` | Assign fee structure to student account | Admin / Accountant |
| `GET` | `/api/v1/fees/students/:studentId/ledger` | Fetch immutable student general ledger | Authenticated |
| `GET` | `/api/v1/fees/students/:studentId/clearance` | Evaluate student fee examination clearance | Exam Cell / Staff |
| `GET` | `/api/v1/fees/scholarships` | List available scholarships catalog | Authenticated |
| `POST` | `/api/v1/fees/concessions` | Submit concession or scholarship request | Accountant / Staff |
| `POST` | `/api/v1/fees/concessions/:id/approve` | Approve concession and credit student ledger | Principal / Admin |
| `POST` | `/api/v1/fees/concessions/:id/reject` | Reject concession request with reason | Principal / Admin |
| `GET` | `/api/v1/fees/receipts/:id` | Fetch official payment receipt by ID or number | Authenticated |
| `GET` | `/api/v1/fees/students/:studentId/receipts` | Fetch all payment receipts for student | Student / Parent / Staff |
| `POST` | `/api/v1/fees/refunds` | Submit fee refund or excess deposit return claim | Accountant / Staff |
| `POST` | `/api/v1/fees/refunds/:id/approve` | Authorize and disburse fee refund | Principal / Admin |
| `GET` | `/api/v1/fees/dashboard` | Executive financial analytics & collection rates | Principal / Admin |
| `POST` | `/api/v1/payments/razorpay/create-order` | Generate cryptographic Razorpay order | Student / Parent / Staff |
| `POST` | `/api/v1/payments/razorpay/verify` | Verify Razorpay payment signature & update ledger | Student / Parent / Staff |
| `POST` | `/api/v1/payments/razorpay/webhook` | Idempotent Razorpay webhook listener | Razorpay Server |
| `POST` | `/api/v1/payments/offline` | Record offline cashier payment submission | Cashier / Staff |
| `GET` | `/api/v1/payments/offline/pending` | Fetch pending offline verification queue | Accountant / Admin |
| `POST` | `/api/v1/payments/offline/:id/verify` | Verify offline payment & issue cleared receipt | Accountant / Admin |
| `POST` | `/api/v1/payments/offline/:id/reject` | Reject offline submission with feedback | Accountant / Admin |

---

### 4. Frontend User Experience & Management Portal

**Route**: `/fees` — `FeeManagementPage.jsx`:
- **Executive Financial Ribbon**: Total Assigned, Total Collected, Outstanding Due, Overdue Balance, Offline Queue Count, and Open Refunds Count.
- **Tab 1: Fee Structures & Fee Heads**:
  - Displays stream fee packages (MPC, BiPC, MA) with installment schedules.
  - Lists configurable fee heads (Tuition, Lab, Library, IT, Sports, Transport, Hostel).
- **Tab 2: Student Accounts & Ledgers**:
  - Live candidate search & selection.
  - Balance cards: Net Payable, Total Paid, Balance Due, and Overdue Dues.
  - Installment breakdown with status badges (`PAID`, `PENDING`, `OVERDUE`).
  - Immutable chronological student financial ledger with running balances.
- **Tab 3: Online & Cashier Payments**:
  - Razorpay Online Simulator with installment picker and instant signature clearance.
  - Offline Cashier Desk recording physical cash, cheques, demand drafts, or bank transfers.
  - Accountant Verification Queue with one-click "Verify & Issue Receipt" or "Reject" actions.
- **Tab 4: Official Payment Receipts**:
  - Searchable receipt cards displaying receipt numbers, student roll, mode, and date.
  - High-fidelity printable receipt modal featuring institutional header, receipt number, breakdown, and signature area.
- **Tab 5: Scholarships & Refunds**:
  - Concession intake & review cards.
  - Refund request submission and administrative approval workflow.
- **Role Perspective Switcher**:
  - Switch between Principal/Admin, Accountant/Cashier, Student ("My Fees"), and Parent ("Child Fee Overview").

---

### 5. Automated Verification & Quality Assurance

- **Test Suite**: `scripts/test-fee-module.js`
- **Results**: **74 / 74 Unit & Integration Tests Passing Cleanly**
  - Group 1: Database Migration Schema Integrity (12 assertions)
  - Group 2: Safe Decimal Monetary Math & Precision (4 assertions)
  - Group 3: Fee Heads & Dynamic Fee Structures (6 assertions)
  - Group 4: Student Fee Account Assignment & Installments (10 assertions)
  - Group 5: Scholarships, Concessions & Approval Workflow (6 assertions)
  - Group 6: Razorpay Online Payments & Signatures (10 assertions)
  - Group 7: Idempotent Webhook Processing (2 assertions)
  - Group 8: Cashier Offline Payments & Verification (4 assertions)
  - Group 9: Overpayment & Student Credit Balances (2 assertions)
  - Group 10: Refund Requests & Approvals (3 assertions)
  - Group 11: Cross-Module Integration Hooks (3 assertions)
  - Group 12: Executive Financial Dashboard Metrics (4 assertions)
  - Group 13: REST API Routes & Controllers (4 assertions)
  - Group 14: Frontend Route & Bundle Verification (3 assertions)
- **Monorepo Full Test Suite (`npm test`)**:
  - **609 / 609 Total Tests Passing across 15 Suites**
- **Production Client Build**:
  - `npm run build --prefix client` passed in 7.11s (`dist/assets/FeeManagementPage-bNRTZfju.js`: 44.26 kB).
