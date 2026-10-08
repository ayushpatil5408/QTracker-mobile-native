-- ============================================================================
-- Migration: 20261007000003_add_study_session_client_submission_id.sql
-- Description: Add client_submission_id column and user-scoped unique partial
--              index to study_sessions table to guarantee server-side idempotency
--              and eliminate duplicate records across network retries.
-- Phase: 7.2 Offline Submission & Reliable Synchronization
-- ============================================================================

-- Add client_submission_id to study_sessions table if it doesn't already exist.
-- Nullable to safely support pre-existing historical records without data backfill risk.
ALTER TABLE public.study_sessions
  ADD COLUMN IF NOT EXISTS client_submission_id TEXT;

-- Create user-scoped partial unique index.
-- Guarantees that (user_id, client_submission_id) is strictly unique per user
-- while allowing historical records with NULL client_submission_id.
-- Scoping uniqueness to user_id ensures distinct students can never collide.
CREATE UNIQUE INDEX IF NOT EXISTS idx_study_sessions_user_client_submission_id
  ON public.study_sessions (user_id, client_submission_id)
  WHERE client_submission_id IS NOT NULL;
