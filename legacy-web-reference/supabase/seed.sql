-- ==============================================================================
-- QTRACKER DEVELOPMENT SEED SCRIPT (OPTIONAL / DEVELOPMENT ONLY)
-- WARNING: DO NOT RUN THIS IN PRODUCTION.
-- The default production database should be clean.
-- ==============================================================================

-- Example: Seed standard subjects for a development test user
-- Replace '00000000-0000-0000-0000-000000000000' with your local test user id
/*
DO $$
DECLARE
  v_test_user_id UUID := '00000000-0000-0000-0000-000000000000';
  v_physics_id UUID;
  v_neet_id UUID;
BEGIN
  -- Insert test subjects
  INSERT INTO public.subjects (user_id, name)
  VALUES (v_test_user_id, 'Physics')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_physics_id;

  INSERT INTO public.subjects (user_id, name)
  VALUES (v_test_user_id, 'Chemistry')
  ON CONFLICT DO NOTHING;

  -- Insert optional test exam
  INSERT INTO public.exams (user_id, name)
  VALUES (v_test_user_id, 'NEET PG')
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_neet_id;
END $$;
*/
