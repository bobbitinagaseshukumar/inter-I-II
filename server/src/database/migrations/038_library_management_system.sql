-- =====================================================================
-- Migration 038: Complete College Library Management System (V2)
-- Extends canonical 010 library schema + integrates student_fee_accounts,
-- isolated library visits/reading room seats, copy-level locking & policies
-- =====================================================================

-- 1. Ensure Assistant Librarian role exists
INSERT INTO roles (name, display_name, description)
VALUES (
  'assistant_librarian',
  'Assistant Librarian',
  'Library circulation desk, returns, inventory scanning, fine counter collection, and reading room management'
)
ON CONFLICT (name) DO NOTHING;

-- 2. Extend existing taxonomy & catalog tables
ALTER TABLE library_categories ADD COLUMN IF NOT EXISTS category_type VARCHAR(50) DEFAULT 'academic';
ALTER TABLE library_categories ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 100;

INSERT INTO library_categories (code, name, academic_level, description, category_type, sort_order)
VALUES
  ('CAT-MPC', 'MPC Core Textbooks', 'Intermediate 1st & 2nd Year', 'Mathematics, Physics & Chemistry core board textbooks', 'academic', 11),
  ('CAT-BIPC', 'BiPC Core Textbooks', 'Intermediate 1st & 2nd Year', 'Botany, Zoology, Physics & Chemistry board textbooks', 'academic', 12),
  ('CAT-LANG', 'Second Languages (Sanskrit / Telugu / Hindi)', 'Intermediate 1st & 2nd Year', 'Intermediate language textbooks and grammar guides', 'academic', 13),
  ('CAT-CEC', 'CEC / MEC Humanities & Economics', 'Intermediate 1st & 2nd Year', 'Civics, Economics, and Commerce reference volumes', 'academic', 14),
  ('CAT-LAB', 'Laboratory Practical Manuals', 'Intermediate 1st & 2nd Year', 'Physics, Chemistry, Botany & Zoology practical records and manuals', 'reference', 15),
  ('CAT-ARCHIVE', 'Previous Question Banks & Model Papers', 'Intermediate 1st & 2nd Year', 'Board exam & entrance test solved question banks', 'competitive', 16)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE library_books ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS academic_year_scope VARCHAR(50) DEFAULT 'all';
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS call_number VARCHAR(50);
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS total_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS available_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS issued_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS reserved_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS lost_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS damaged_copies INT DEFAULT 0;
ALTER TABLE library_books ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS library_book_authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES library_authors(id) ON DELETE CASCADE,
  author_role VARCHAR(40) DEFAULT 'primary', -- 'primary', 'co_author', 'editor', 'translator'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(book_id, author_id)
);

-- 3. Extend physical copy inventory & track copy history
ALTER TABLE library_book_copies ADD COLUMN IF NOT EXISTS library_location_notes TEXT;
ALTER TABLE library_book_copies ADD COLUMN IF NOT EXISTS last_issued_at TIMESTAMPTZ;
ALTER TABLE library_book_copies ADD COLUMN IF NOT EXISTS last_returned_at TIMESTAMPTZ;
ALTER TABLE library_book_copies ADD COLUMN IF NOT EXISTS damage_notes TEXT;
ALTER TABLE library_book_copies ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS library_inventory_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  copy_id UUID NOT NULL REFERENCES library_book_copies(id) ON DELETE CASCADE,
  previous_status VARCHAR(50),
  new_status VARCHAR(50) NOT NULL,
  previous_condition VARCHAR(50),
  new_condition VARCHAR(50),
  previous_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
  new_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
  change_reason TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_inv_hist_copy ON library_inventory_history(copy_id, created_at DESC);

-- 4. Extend circulation policies, loans, reservations, fines
ALTER TABLE library_circulation_policies ADD COLUMN IF NOT EXISTS academic_year_scope VARCHAR(50) DEFAULT 'all';
ALTER TABLE library_circulation_policies ADD COLUMN IF NOT EXISTS priority_order INT DEFAULT 10;
ALTER TABLE library_circulation_policies ADD COLUMN IF NOT EXISTS allow_self_renewal BOOLEAN DEFAULT TRUE;
ALTER TABLE library_circulation_policies ADD COLUMN IF NOT EXISTS suspension_on_overdue_days INT DEFAULT 30;

ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS original_due_date TIMESTAMPTZ;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS academic_year_id INT REFERENCES academic_years(id) ON DELETE SET NULL;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS branch_id INT REFERENCES branches(id) ON DELETE SET NULL;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS overdue_days INT DEFAULT 0;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS overdue_marked_at TIMESTAMPTZ;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS fine_accrued NUMERIC(10, 2) DEFAULT 0.00;
ALTER TABLE library_loans ADD COLUMN IF NOT EXISTS return_remarks TEXT;

UPDATE library_loans SET original_due_date = due_date WHERE original_due_date IS NULL;

ALTER TABLE library_reservations ADD COLUMN IF NOT EXISTS priority_score INT DEFAULT 100;
ALTER TABLE library_reservations ADD COLUMN IF NOT EXISTS hold_hours INT DEFAULT 48;
ALTER TABLE library_reservations ADD COLUMN IF NOT EXISTS fulfilled_loan_id UUID REFERENCES library_loans(id) ON DELETE SET NULL;

ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS fee_account_id UUID REFERENCES student_fee_accounts(id) ON DELETE SET NULL;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS student_profile_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS faculty_profile_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS accountant_reconciled BOOLEAN DEFAULT FALSE;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS accountant_reconciled_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS accountant_reconciled_at TIMESTAMPTZ;
ALTER TABLE library_fines ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE TABLE IF NOT EXISTS library_fine_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fine_id UUID NOT NULL REFERENCES library_fines(id) ON DELETE CASCADE,
  adjustment_type VARCHAR(40) NOT NULL, -- 'waiver', 'surcharge', 'write_off', 'correction'
  amount NUMERIC(10, 2) NOT NULL,
  reason TEXT NOT NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. Extend Digital Resources & Versioning
ALTER TABLE library_digital_resources ADD COLUMN IF NOT EXISTS book_id UUID REFERENCES library_books(id) ON DELETE SET NULL;
ALTER TABLE library_digital_resources ADD COLUMN IF NOT EXISTS version_label VARCHAR(40) DEFAULT 'v1.0';
ALTER TABLE library_digital_resources ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE library_digital_resources ADD COLUMN IF NOT EXISTS academic_year_scope VARCHAR(50) DEFAULT 'all';
ALTER TABLE library_digital_resources ADD COLUMN IF NOT EXISTS is_reference_only BOOLEAN DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS library_resource_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES library_digital_resources(id) ON DELETE CASCADE,
  version_label VARCHAR(40) NOT NULL,
  file_url TEXT,
  changelog TEXT,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. Isolated Library Reading Room Seats, Seat Reservations & Visits
-- Strictly separated from academic class attendance_records
CREATE TABLE IF NOT EXISTS library_reading_room_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  library_location_id UUID NOT NULL REFERENCES libraries(id) ON DELETE CASCADE,
  seat_code VARCHAR(40) NOT NULL,
  zone VARCHAR(80) DEFAULT 'Silent Zone A',
  has_power_outlet BOOLEAN DEFAULT TRUE,
  seat_type VARCHAR(40) DEFAULT 'standard', -- 'standard', 'study_carrel', 'digital_workstation'
  status VARCHAR(40) DEFAULT 'available', -- 'available', 'occupied', 'reserved', 'maintenance'
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(library_location_id, seat_code)
);

CREATE TABLE IF NOT EXISTS library_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_code VARCHAR(50) UNIQUE NOT NULL,
  membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_profile_id UUID REFERENCES student_profiles(id) ON DELETE SET NULL,
  faculty_profile_id UUID REFERENCES faculty_profiles(id) ON DELETE SET NULL,
  library_location_id UUID REFERENCES libraries(id) ON DELETE SET NULL,
  seat_id UUID REFERENCES library_reading_room_seats(id) ON DELETE SET NULL,
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  check_out_at TIMESTAMPTZ,
  duration_minutes INT,
  purpose VARCHAR(100) DEFAULT 'Reading & Self-Study', -- 'Reading & Self-Study', 'Book Borrowing', 'Reference Research', 'Digital Resource Access', 'Quiet Exam Prep'
  status VARCHAR(30) DEFAULT 'checked_in', -- 'checked_in', 'checked_out'
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_visits_date ON library_visits(visit_date, status);
CREATE INDEX IF NOT EXISTS idx_lib_visits_member ON library_visits(membership_id);

CREATE TABLE IF NOT EXISTS library_seat_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seat_id UUID NOT NULL REFERENCES library_reading_room_seats(id) ON DELETE CASCADE,
  membership_id UUID NOT NULL REFERENCES library_memberships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reservation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status VARCHAR(30) DEFAULT 'reserved', -- 'reserved', 'checked_in', 'completed', 'cancelled', 'expired'
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lib_seat_res_lookup ON library_seat_reservations(seat_id, reservation_date, status);

-- 7. Library Governance Settings
CREATE TABLE IF NOT EXISTS library_settings (
  id INT PRIMARY KEY DEFAULT 1,
  parent_view_enabled BOOLEAN DEFAULT TRUE,
  default_hold_hours INT DEFAULT 48,
  auto_overdue_suspension_days INT DEFAULT 30,
  fine_receipt_prefix VARCHAR(20) DEFAULT 'LIB-FIN',
  loan_number_prefix VARCHAR(20) DEFAULT 'LOAN',
  allow_faculty_reference_loan BOOLEAN DEFAULT TRUE,
  allow_student_self_renewal BOOLEAN DEFAULT TRUE,
  reading_room_max_hours INT DEFAULT 4,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO library_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Seed initial reading room & digital seats for LIB-READ, LIB-MAIN, and LIB-DIGI
DO $$
DECLARE
  v_read_id UUID;
  v_main_id UUID;
  v_digi_id UUID;
  i INT;
BEGIN
  SELECT id INTO v_read_id FROM libraries WHERE code = 'LIB-READ' LIMIT 1;
  SELECT id INTO v_main_id FROM libraries WHERE code = 'LIB-MAIN' LIMIT 1;
  SELECT id INTO v_digi_id FROM libraries WHERE code = 'LIB-DIGI' LIMIT 1;

  IF v_read_id IS NOT NULL THEN
    FOR i IN 1..12 LOOP
      INSERT INTO library_reading_room_seats (library_location_id, seat_code, zone, has_power_outlet, seat_type)
      VALUES (v_read_id, 'SR-' || LPAD(i::text, 2, '0'), 'Silent Reading Hall', (i % 2 = 0), 'study_carrel')
      ON CONFLICT (library_location_id, seat_code) DO NOTHING;
    END LOOP;
  END IF;

  IF v_main_id IS NOT NULL THEN
    FOR i IN 1..8 LOOP
      INSERT INTO library_reading_room_seats (library_location_id, seat_code, zone, has_power_outlet, seat_type)
      VALUES (v_main_id, 'MN-' || LPAD(i::text, 2, '0'), 'Main Reference Table', TRUE, 'standard')
      ON CONFLICT (library_location_id, seat_code) DO NOTHING;
    END LOOP;
  END IF;

  IF v_digi_id IS NOT NULL THEN
    FOR i IN 1..6 LOOP
      INSERT INTO library_reading_room_seats (library_location_id, seat_code, zone, has_power_outlet, seat_type)
      VALUES (v_digi_id, 'DG-' || LPAD(i::text, 2, '0'), 'Digital Workstation Bay', TRUE, 'digital_workstation')
      ON CONFLICT (library_location_id, seat_code) DO NOTHING;
    END LOOP;
  END IF;
END $$;
