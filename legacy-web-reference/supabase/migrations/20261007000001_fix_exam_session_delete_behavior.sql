-- QTracker Database Migration: Fix Exam Session Delete Behavior
-- Migration ID: 20261007000001_fix_exam_session_delete_behavior
--
-- Objective:
-- Change composite foreign key fk_sessions_exam_ownership from ON DELETE SET NULL
-- to ON DELETE RESTRICT.
--
-- Rationale:
-- 1. In the composite relationship study_sessions(exam_id, user_id) -> exams(id, user_id),
--    ON DELETE SET NULL is structurally inconsistent because study_sessions.user_id is NOT NULL.
-- 2. QTracker enforces soft-archival (archiveExam) as the intended lifecycle for exams.
--    Historical study session records must remain permanently linked to their original exams,
--    preventing silent dissociation. Hard-deleting an exam that has recorded study sessions
--    must be rejected by the PostgreSQL engine.
--
-- Guarantees Preserved:
-- - Composite (exam_id, user_id) cross-ownership protection remains 100% active.
-- - Existing data, table structures, and indexes are preserved.
-- - Existing RLS policies remain untouched.
-- - Nullable exam_id for general study sessions without an exam remains valid.

ALTER TABLE public.study_sessions
  DROP CONSTRAINT IF EXISTS fk_sessions_exam_ownership;

ALTER TABLE public.study_sessions
  ADD CONSTRAINT fk_sessions_exam_ownership
  FOREIGN KEY (exam_id, user_id)
  REFERENCES public.exams(id, user_id)
  ON DELETE RESTRICT;
