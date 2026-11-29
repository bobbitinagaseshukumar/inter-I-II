-- =====================================================================
-- Migration 010: Complete College Library Management System
-- Module 12: Book Catalogue, Copies, Membership, Circulation Policies,
--            Issues, Returns, Renewals, Reservations, Overdue & Fines,
--            Lost/Damaged Incidents, Acquisitions, Periodicals,
--            Digital Resources & Inventory Stock Auditing
-- =====================================================================

-- 1. LIBRARY LOCATIONS / BRANCH COLLECTIONS
CREATE TABLE IF NOT EXISTS libraries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    location_type VARCHAR(50) DEFAULT 'main', -- 'main', 'department', 'lab_reference', 'reading_room', 'digital'
    building VARCHAR(100),
    floor VARCHAR(50),
    room_number VARCHAR(50),
    contact_email VARCHAR(150),
    contact_phone VARCHAR(50),
    librarian_in_charge_id UUID REFERENCES users(id) ON DELETE SET NULL,
    operating_schedule JSONB DEFAULT '{"mon_fri": "08:00 - 18:00", "sat": "09:00 - 14:00", "sun": "closed"}'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_libraries_code ON libraries(code);
CREATE INDEX IF NOT EXISTS idx_libraries_active ON libraries(is_active);

-- Seed default library collections
INSERT INTO libraries (code, name, location_type, building, floor, room_number, contact_email, contact_phone)
VALUES
  ('LIB-MAIN', 'Central Institutional Library', 'main', 'Dr. Sarvepalli Radhakrishnan Block', '1st & 2nd Floor', 'Hall 101-105', 'library@intercollege.edu', '+91 (040) 2345-6790'),
  ('LIB-SCI', 'Science & Lab Reference Collection', 'department', 'Science Complex', 'Ground Floor', 'Lab Wing B', 'science.lib@intercollege.edu', '+91 (040) 2345-6791'),
  ('LIB-READ', 'Student Silent Reading Room', 'reading_room', 'Academic Block', '3rd Floor', 'Room 304', 'reading@intercollege.edu', '+91 (040) 2345-6792'),
  ('LIB-DIGI', 'Digital E-Learning Resource Center', 'digital', 'Computer Science Center', '1st Floor', 'Lab 2', 'digital.library@intercollege.edu', '+91 (040) 2345-6793')
ON CONFLICT (code) DO NOTHING;

-- 2. LIBRARY CATEGORIES & SUBCATEGORIES
CREATE TABLE IF NOT EXISTS library_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    parent_id UUID REFERENCES library_categories(id) ON DELETE SET NULL,
    academic_level VARCHAR(50) DEFAULT 'Intermediate 1st & 2nd Year',
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_categories_code ON library_categories(code);

-- Seed comprehensive academic categories
INSERT INTO library_categories (code, name, academic_level, description)
VALUES
  ('CAT-MATH', 'Mathematics', 'Intermediate 1st & 2nd Year', 'Algebra, Trigonometry, Calculus, Coordinate Geometry & Vectors'),
  ('CAT-PHYS', 'Physics', 'Intermediate 1st & 2nd Year', 'Mechanics, Thermodynamics, Optics, Electromagnetism & Modern Physics'),
  ('CAT-CHEM', 'Chemistry', 'Intermediate 1st & 2nd Year', 'Physical, Inorganic, and Organic Chemistry curriculum'),
  ('CAT-BIO', 'Biology & Life Sciences', 'Intermediate 1st & 2nd Year', 'Botany, Zoology, Genetics, and Human Physiology'),
  ('CAT-CS', 'Computer Science & IT', 'All Levels', 'Programming, Web Fundamentals, Data Structures & Python'),
  ('CAT-ENG', 'English & Literature', 'Intermediate 1st & 2nd Year', 'English Poetry, Prose, Grammar & Communication Skills'),
  ('CAT-COMM', 'Commerce & Accountancy', 'Intermediate 1st & 2nd Year', 'Accountancy, Business Studies & Economics'),
  ('CAT-COMPETITIVE', 'Competitive Exam Preparation', 'Intermediate 2nd Year', 'IIT-JEE Main & Advanced, NEET-UG, EAMCET & Olympiad Preparatory Books'),
  ('CAT-GK', 'General Knowledge & Encyclopedias', 'All Levels', 'Yearbooks, General Knowledge, Civil Services foundation & Periodicals'),
  ('CAT-REF', 'Institutional Reference Volumes', 'Faculty & Reference Only', 'Exclusive reference dictionaries, standard faculty handbooks & rare publications')
ON CONFLICT (code) DO NOTHING;

-- 3. AUTHORS MASTER
CREATE TABLE IF NOT EXISTS library_authors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    biography TEXT,
    affiliation VARCHAR(150),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_authors_name ON library_authors(name);

-- 4. PUBLISHERS MASTER
CREATE TABLE IF NOT EXISTS library_publishers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) UNIQUE NOT NULL,
    address TEXT,
    contact_email VARCHAR(150),
    website VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_publishers_name ON library_publishers(name);

-- 5. BOOK CATALOGUE MASTER (TITLES)
CREATE TABLE IF NOT EXISTS library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    subtitle VARCHAR(255),
    isbn_10 VARCHAR(20),
    isbn_13 VARCHAR(30),
    author_id UUID REFERENCES library_authors(id) ON DELETE SET NULL,
    primary_author VARCHAR(150) NOT NULL,
    co_authors TEXT[] DEFAULT ARRAY[]::text[],
    publisher_id UUID REFERENCES library_publishers(id) ON DELETE SET NULL,
    publisher_name VARCHAR(150),
    edition VARCHAR(50),
    publication_year INT,
    language VARCHAR(50) DEFAULT 'English',
    category_id UUID REFERENCES library_categories(id) ON DELETE SET NULL,
    category_name VARCHAR(100),
    subject VARCHAR(100),
    description TEXT,
    keywords TEXT[] DEFAULT ARRAY[]::text[],
    page_count INT,
    cover_image_url TEXT,
    physical_format VARCHAR(50) DEFAULT 'Paperback', -- 'Paperback', 'Hardcover', 'Spiral', 'Boxed Set'
    recommended_academic_level VARCHAR(50) DEFAULT 'Intermediate 1st & 2nd Year',
    shelf_location VARCHAR(50),
    rack_number VARCHAR(50),
    accession_number_prefix VARCHAR(20) DEFAULT 'ACC',
    is_reference_only BOOLEAN DEFAULT FALSE,
    is_restricted_circulation BOOLEAN DEFAULT FALSE,
    is_archived BOOLEAN DEFAULT FALSE,
    archived_at TIMESTAMPTZ,
    archived_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_books_title ON library_books(title);
CREATE INDEX IF NOT EXISTS idx_lib_books_isbn13 ON library_books(isbn_13);
CREATE INDEX IF NOT EXISTS idx_lib_books_author ON library_books(primary_author);
CREATE INDEX IF NOT EXISTS idx_lib_books_subject ON library_books(subject);
CREATE INDEX IF NOT EXISTS idx_lib_books_archived ON library_books(is_archived);

-- 6. PHYSICAL COPIES INVENTORY
CREATE TABLE IF NOT EXISTS library_book_copies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE RESTRICT,
    accession_number VARCHAR(50) UNIQUE NOT NULL,
    barcode VARCHAR(100) UNIQUE NOT NULL,
    rfid_tag VARCHAR(100),
    library_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
    shelf_location VARCHAR(50),
    rack_number VARCHAR(50),
    purchase_date DATE DEFAULT CURRENT_DATE,
    purchase_price NUMERIC(10, 2) DEFAULT 0.00,
    funding_source VARCHAR(100) DEFAULT 'College Library Fund',
    condition VARCHAR(50) DEFAULT 'Good Condition', -- 'Good Condition', 'Minor Damage', 'Major Damage', 'Missing Pages', 'Water Damage', 'Lost'
    status VARCHAR(50) DEFAULT 'available', -- 'available', 'issued', 'reserved', 'reference_only', 'under_maintenance', 'lost', 'damaged', 'withdrawn', 'archived'
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_copy_status CHECK (status IN (
      'available', 'issued', 'reserved', 'reference_only',
      'under_maintenance', 'lost', 'damaged', 'withdrawn', 'archived'
    ))
);

CREATE INDEX IF NOT EXISTS idx_lib_copies_book_id ON library_book_copies(book_id);
CREATE INDEX IF NOT EXISTS idx_lib_copies_accession ON library_book_copies(accession_number);
CREATE INDEX IF NOT EXISTS idx_lib_copies_barcode ON library_book_copies(barcode);
CREATE INDEX IF NOT EXISTS idx_lib_copies_status ON library_book_copies(status);

-- 7. LIBRARY MEMBERSHIP (LINKED TO EXISTING USERS)
CREATE TABLE IF NOT EXISTS library_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_number VARCHAR(50) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_profile_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
    faculty_profile_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
    member_category VARCHAR(50) NOT NULL, -- 'student', 'faculty', 'research_staff', 'staff'
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'pending', 'suspended', 'expired', 'closed'
    suspension_reason TEXT,
    max_books_allowed INT DEFAULT 3,
    current_active_loans_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id),
    CONSTRAINT check_membership_status CHECK (status IN ('active', 'pending', 'suspended', 'expired', 'closed'))
);

CREATE INDEX IF NOT EXISTS idx_lib_memberships_number ON library_memberships(member_number);
CREATE INDEX IF NOT EXISTS idx_lib_memberships_user ON library_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_lib_memberships_status ON library_memberships(status);

-- 8. CONFIGURABLE CIRCULATION POLICIES
CREATE TABLE IF NOT EXISTS library_circulation_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    member_category VARCHAR(50) NOT NULL, -- 'student', 'faculty', 'research_staff', 'staff'
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    book_category_id UUID REFERENCES library_categories(id) ON DELETE SET NULL,
    library_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
    max_books_allowed INT NOT NULL DEFAULT 3,
    loan_duration_days INT NOT NULL DEFAULT 14,
    max_renewals INT NOT NULL DEFAULT 2,
    renewal_duration_days INT NOT NULL DEFAULT 14,
    grace_period_days INT NOT NULL DEFAULT 2,
    fine_calculation_method VARCHAR(50) DEFAULT 'per_day', -- 'per_day', 'fixed_slab'
    fine_amount_per_day NUMERIC(8, 2) NOT NULL DEFAULT 2.00,
    max_fine_limit NUMERIC(8, 2) NOT NULL DEFAULT 200.00,
    allow_reservations BOOLEAN DEFAULT TRUE,
    allow_reference_borrowing BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_circ_policies_category ON library_circulation_policies(member_category);

-- Seed default borrowing policies
INSERT INTO library_circulation_policies (
  code, name, member_category, max_books_allowed, loan_duration_days,
  max_renewals, renewal_duration_days, grace_period_days, fine_amount_per_day, max_fine_limit, allow_reservations
)
VALUES
  ('POL-STU-STD', 'Standard Student Borrowing Policy', 'student', 3, 14, 2, 14, 2, 2.00, 200.00, TRUE),
  ('POL-FAC-STD', 'Faculty Academic Research Policy', 'faculty', 10, 30, 4, 30, 7, 0.00, 0.00, TRUE),
  ('POL-STAFF-STD', 'Non-Teaching Staff Borrowing Policy', 'staff', 2, 14, 1, 14, 3, 1.00, 100.00, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 9. CIRCULATION LOANS (ISSUES & RETURNS)
CREATE TABLE IF NOT EXISTS library_loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_number VARCHAR(50) UNIQUE NOT NULL,
    copy_id UUID NOT NULL REFERENCES library_book_copies(id) ON DELETE RESTRICT,
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE RESTRICT,
    membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    policy_id UUID REFERENCES library_circulation_policies(id) ON DELETE SET NULL,
    policy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb, -- Historical snapshot of loan rules
    issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date TIMESTAMPTZ NOT NULL,
    returned_at TIMESTAMPTZ,
    issued_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    received_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    renewal_count INT DEFAULT 0,
    last_renewed_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'returned', 'overdue', 'lost', 'damaged'
    return_condition VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_loan_status CHECK (status IN ('active', 'returned', 'overdue', 'lost', 'damaged'))
);

CREATE INDEX IF NOT EXISTS idx_lib_loans_copy ON library_loans(copy_id);
CREATE INDEX IF NOT EXISTS idx_lib_loans_member ON library_loans(membership_id);
CREATE INDEX IF NOT EXISTS idx_lib_loans_status ON library_loans(status);
CREATE INDEX IF NOT EXISTS idx_lib_loans_due ON library_loans(due_date);

-- 10. LOAN RENEWALS AUDIT
CREATE TABLE IF NOT EXISTS library_loan_renewals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES library_loans(id) ON DELETE CASCADE,
    previous_due_date TIMESTAMPTZ NOT NULL,
    new_due_date TIMESTAMPTZ NOT NULL,
    renewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    renewal_channel VARCHAR(50) DEFAULT 'portal', -- 'portal', 'librarian_desk', 'auto'
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_renewals_loan ON library_loan_renewals(loan_id);

-- 11. BOOK RESERVATIONS AND WAITLIST QUEUE
CREATE TABLE IF NOT EXISTS library_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_number VARCHAR(50) UNIQUE NOT NULL,
    book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE RESTRICT,
    membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    preferred_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
    assigned_copy_id UUID REFERENCES library_book_copies(id) ON DELETE SET NULL,
    queue_position INT NOT NULL DEFAULT 1,
    status VARCHAR(50) DEFAULT 'requested', -- 'requested', 'queued', 'available_for_collection', 'collected', 'expired', 'cancelled'
    collection_deadline TIMESTAMPTZ,
    notified_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_reservation_status CHECK (status IN (
      'requested', 'queued', 'available_for_collection', 'collected', 'expired', 'cancelled'
    ))
);

CREATE INDEX IF NOT EXISTS idx_lib_res_book ON library_reservations(book_id);
CREATE INDEX IF NOT EXISTS idx_lib_res_member ON library_reservations(membership_id);
CREATE INDEX IF NOT EXISTS idx_lib_res_status ON library_reservations(status);

-- 12. LIBRARY FINES
CREATE TABLE IF NOT EXISTS library_fines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fine_reference VARCHAR(50) UNIQUE NOT NULL,
    loan_id UUID REFERENCES library_loans(id) ON DELETE SET NULL,
    membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    copy_id UUID REFERENCES library_book_copies(id) ON DELETE SET NULL,
    fine_reason VARCHAR(100) DEFAULT 'Overdue Book Return', -- 'Overdue Book Return', 'Damage Assessment', 'Lost Book Replacement', 'Late Renewal'
    overdue_days INT DEFAULT 0,
    rate_applied NUMERIC(8, 2) DEFAULT 0.00,
    calculated_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    adjustment_amount NUMERIC(10, 2) DEFAULT 0.00,
    waived_amount NUMERIC(10, 2) DEFAULT 0.00,
    paid_amount NUMERIC(10, 2) DEFAULT 0.00,
    balance_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'unpaid', -- 'unpaid', 'partially_paid', 'paid', 'waived', 'disputed'
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_fine_status CHECK (status IN ('unpaid', 'partially_paid', 'paid', 'waived', 'disputed'))
);

CREATE INDEX IF NOT EXISTS idx_lib_fines_member ON library_fines(membership_id);
CREATE INDEX IF NOT EXISTS idx_lib_fines_loan ON library_fines(loan_id);
CREATE INDEX IF NOT EXISTS idx_lib_fines_status ON library_fines(status);

-- 13. FINE PAYMENTS & RECEIPTS
CREATE TABLE IF NOT EXISTS library_fine_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number VARCHAR(50) UNIQUE NOT NULL,
    fine_id UUID NOT NULL REFERENCES library_fines(id) ON DELETE RESTRICT,
    membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE RESTRICT,
    amount_paid NUMERIC(10, 2) NOT NULL,
    payment_method VARCHAR(50) DEFAULT 'cash', -- 'cash', 'upi_counter', 'existing_fee_portal', 'dd'
    transaction_reference VARCHAR(100),
    collected_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    payment_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_lib_fine_payments_fine ON library_fine_payments(fine_id);

-- 14. FINE WAIVER REQUESTS & APPROVALS
CREATE TABLE IF NOT EXISTS library_fine_waiver_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fine_id UUID NOT NULL REFERENCES library_fines(id) ON DELETE CASCADE,
    membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE RESTRICT,
    requested_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    waive_amount NUMERIC(10, 2) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 15. RESOURCE INCIDENTS (LOST, DAMAGED, MISSING)
CREATE TABLE IF NOT EXISTS library_resource_incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_number VARCHAR(50) UNIQUE NOT NULL,
    copy_id UUID NOT NULL REFERENCES library_book_copies(id) ON DELETE RESTRICT,
    membership_id UUID REFERENCES library_memberships(id) ON DELETE SET NULL,
    incident_category VARCHAR(100) NOT NULL, -- 'Lost by member', 'Damaged by member', 'Missing from shelf', 'Missing during inventory', 'Binding damaged', 'Pages missing', 'Unusable condition'
    reported_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    date_reported DATE DEFAULT CURRENT_DATE,
    description TEXT NOT NULL,
    assessed_cost NUMERIC(10, 2) DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'under_investigation', -- 'under_investigation', 'member_confirmation_required', 'replacement_requested', 'fine_assessed', 'resolved', 'closed'
    resolution TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_incidents_copy ON library_resource_incidents(copy_id);

-- 16. ACQUISITIONS & BOOK PURCHASE REQUESTS
CREATE TABLE IF NOT EXISTS library_acquisition_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(150) NOT NULL,
    isbn VARCHAR(30),
    publisher VARCHAR(150),
    subject VARCHAR(100),
    quantity INT NOT NULL DEFAULT 1,
    estimated_price NUMERIC(10, 2) DEFAULT 0.00,
    reason_for_purchase TEXT NOT NULL,
    academic_requirement TEXT,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    priority VARCHAR(50) DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'
    requested_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'submitted', -- 'draft', 'submitted', 'dept_review', 'librarian_review', 'principal_approval', 'approved', 'rejected', 'ordered', 'received'
    approval_stage VARCHAR(50) DEFAULT 'librarian_review',
    decision_notes TEXT,
    decided_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_acq_status ON library_acquisition_requests(status);

-- 17. PURCHASE ORDERS & RECEIVING
CREATE TABLE IF NOT EXISTS library_purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number VARCHAR(50) UNIQUE NOT NULL,
    acquisition_request_id UUID REFERENCES library_acquisition_requests(id) ON DELETE SET NULL,
    supplier VARCHAR(150) NOT NULL,
    invoice_reference VARCHAR(100),
    purchase_date DATE DEFAULT CURRENT_DATE,
    quantity INT NOT NULL,
    unit_cost NUMERIC(10, 2) NOT NULL,
    total_cost NUMERIC(12, 2) NOT NULL,
    funding_source VARCHAR(100) DEFAULT 'College Library Acquisition Fund',
    delivery_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'partially_received', 'received', 'cancelled'
    received_date DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 18. PERIODICALS, JOURNALS AND MAGAZINES
CREATE TABLE IF NOT EXISTS library_periodicals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    publisher VARCHAR(150),
    issn VARCHAR(50),
    category VARCHAR(50) DEFAULT 'academic_journal', -- 'academic_journal', 'research_journal', 'magazine', 'newspaper', 'institutional'
    frequency VARCHAR(50) DEFAULT 'Monthly', -- 'Daily', 'Weekly', 'Bi-Weekly', 'Monthly', 'Quarterly', 'Annual'
    supplier VARCHAR(150),
    subscription_cost NUMERIC(10, 2) DEFAULT 0.00,
    subscription_start_date DATE,
    subscription_end_date DATE,
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS library_periodical_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    periodical_id UUID NOT NULL REFERENCES library_periodicals(id) ON DELETE CASCADE,
    volume VARCHAR(50),
    issue_number VARCHAR(50) NOT NULL,
    publication_date DATE NOT NULL,
    received_date DATE DEFAULT CURRENT_DATE,
    library_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
    rack_location VARCHAR(50),
    format VARCHAR(50) DEFAULT 'Physical', -- 'Physical', 'Digital', 'Both'
    is_reference_only BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 19. DIGITAL RESOURCES & E-LIBRARY
CREATE TABLE IF NOT EXISTS library_digital_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    author VARCHAR(150),
    publisher VARCHAR(150),
    description TEXT,
    subject VARCHAR(100),
    category VARCHAR(100) DEFAULT 'E-Book', -- 'E-Book', 'Research Paper', 'Journal Article', 'PDF Reference', 'Lecture Notes', 'Educational Video', 'External Database'
    resource_type VARCHAR(50) DEFAULT 'pdf', -- 'pdf', 'epub', 'video_link', 'database_link', 'audio'
    file_url TEXT,
    file_size_mb NUMERIC(6, 2),
    access_type VARCHAR(50) DEFAULT 'college_only', -- 'public', 'college_only', 'department_restricted', 'branch_restricted', 'licensed_external'
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    external_access_url TEXT,
    external_usage_instructions TEXT,
    download_count INT DEFAULT 0,
    view_count INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_digital_type ON library_digital_resources(access_type);
CREATE INDEX IF NOT EXISTS idx_lib_digital_cat ON library_digital_resources(category);

CREATE TABLE IF NOT EXISTS library_digital_resource_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID NOT NULL REFERENCES library_digital_resources(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_type VARCHAR(50) DEFAULT 'view', -- 'view', 'download'
    ip_address VARCHAR(50),
    user_agent TEXT,
    accessed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 20. INVENTORY AUDIT SESSIONS & DISCREPANCY RECONCILIATION
CREATE TABLE IF NOT EXISTS library_inventory_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_code VARCHAR(50) UNIQUE NOT NULL,
    session_name VARCHAR(150) NOT NULL,
    library_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
    category_filter UUID REFERENCES library_categories(id) ON DELETE SET NULL,
    shelf_filter VARCHAR(50),
    status VARCHAR(50) DEFAULT 'in_progress', -- 'in_progress', 'completed', 'reconciled', 'cancelled'
    started_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    total_expected_count INT DEFAULT 0,
    scanned_count INT DEFAULT 0,
    verified_count INT DEFAULT 0,
    missing_count INT DEFAULT 0,
    misplaced_count INT DEFAULT 0,
    damaged_count INT DEFAULT 0,
    discrepancies_count INT DEFAULT 0,
    completed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS library_inventory_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES library_inventory_sessions(id) ON DELETE CASCADE,
    copy_id UUID NOT NULL REFERENCES library_book_copies(id) ON DELETE RESTRICT,
    scanned_barcode VARCHAR(100) NOT NULL,
    scanned_location VARCHAR(100),
    expected_location VARCHAR(100),
    verification_status VARCHAR(50) DEFAULT 'verified', -- 'verified', 'misplaced', 'damaged', 'duplicate'
    scanned_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    scanned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 21. LIBRARY AUDIT TRAIL
CREATE TABLE IF NOT EXISTS library_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100),
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_audit_action ON library_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_lib_audit_entity ON library_audit_logs(entity_type, entity_id);
