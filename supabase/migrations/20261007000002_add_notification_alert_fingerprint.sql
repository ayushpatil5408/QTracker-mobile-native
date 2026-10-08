-- ============================================================================
-- Migration: 20261007000002_add_notification_alert_fingerprint.sql
-- Description: Add alert_fingerprint column and user-scoped unique partial index
--              to notifications table to guarantee concurrency-safe idempotency.
-- Phase: 5.1 Alert Deduplication & Integrity Hardening
-- ============================================================================

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS alert_fingerprint TEXT;

-- Create user-scoped partial unique index.
-- This ensures (user_id, alert_fingerprint) is strictly unique per user while
-- allowing standard notifications (e.g. system notices) with NULL fingerprint.
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_fingerprint
  ON public.notifications (user_id, alert_fingerprint)
  WHERE alert_fingerprint IS NOT NULL;

-- Ensure authenticated users have explicit RLS INSERT policy on notifications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'notifications' AND policyname = 'notifications_insert_own'
  ) THEN
    CREATE POLICY "notifications_insert_own"
      ON public.notifications FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;
END
$$;
