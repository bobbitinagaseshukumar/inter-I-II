-- ==============================================================================
-- Migration 015: Make fee_structure_id nullable in student_fee_accounts
-- Allows flexible principal fee agreements & dynamic section fee additions
-- ==============================================================================

-- 1. Drop NOT NULL constraint on fee_structure_id
ALTER TABLE student_fee_accounts ALTER COLUMN fee_structure_id DROP NOT NULL;

-- 2. Drop 3-column unique constraint if exists
ALTER TABLE student_fee_accounts DROP CONSTRAINT IF EXISTS student_fee_accounts_student_id_academic_year_id_fee_struct_key;

-- 3. Ensure (student_id, academic_year_id) is unique so each student has 1 master fee account per academic year
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'student_fee_accounts_student_academic_year_unique'
    ) THEN
        ALTER TABLE student_fee_accounts 
        ADD CONSTRAINT student_fee_accounts_student_academic_year_unique 
        UNIQUE (student_id, academic_year_id);
    END IF;
END $$;
