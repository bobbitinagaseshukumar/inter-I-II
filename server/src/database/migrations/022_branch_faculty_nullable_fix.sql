-- =====================================================================
-- Migration 022: Allow Branch-Wide & General Faculty Assignments
-- Makes subject_id and section_id optional on faculty_assignments so
-- faculty can be assigned to a branch generally as well as per-section/subject.
-- =====================================================================

ALTER TABLE faculty_assignments
    ALTER COLUMN subject_id DROP NOT NULL,
    ALTER COLUMN section_id DROP NOT NULL;
