-- ==============================================================================
-- Migration 016: Make payment_order_id nullable in payments table
-- Allows counter cash payments & offline UTR verified payments
-- ==============================================================================

ALTER TABLE payments ALTER COLUMN payment_order_id DROP NOT NULL;
