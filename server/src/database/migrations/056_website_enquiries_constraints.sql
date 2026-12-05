-- =====================================================================
-- Migration 056: Relax & Extend Status / Priority CHECK Constraints on
-- website_contact_enquiries to match full Prompt 7 lifecycle workflow.
-- =====================================================================

ALTER TABLE website_contact_enquiries
    DROP CONSTRAINT IF EXISTS website_contact_enquiries_status_check,
    DROP CONSTRAINT IF EXISTS website_contact_enquiries_priority_check;

ALTER TABLE website_contact_enquiries
    ADD CONSTRAINT website_contact_enquiries_status_check
        CHECK (status IN (
            'new',
            'pending',
            'assigned',
            'in_review',
            'in_progress',
            'waiting_for_response',
            'responded',
            'resolved',
            'closed',
            'spam',
            'rejected',
            'converted_to_application',
            'archived'
        )),
    ADD CONSTRAINT website_contact_enquiries_priority_check
        CHECK (priority IN ('low', 'normal', 'medium', 'high', 'urgent'));
