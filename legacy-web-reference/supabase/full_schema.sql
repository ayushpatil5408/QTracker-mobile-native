-- ==============================================================================
-- QTRACKER CONSOLIDATED COMPLETE DATABASE SCHEMA & MIGRATIONS
-- Project: QTracker Academic Performance Cockpit
-- Run this in your Supabase Dashboard SQL Editor (https://supabase.com/dashboard/project/wpoalhgnhtttvdhvtvme/sql)
-- ==============================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Helper Functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. SUBJECTS TABLE
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_subjects_id_user_id UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_user_lower_name_active
  ON public.subjects (user_id, lower(name))
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_subjects_user_id
  ON public.subjects (user_id);

DROP TRIGGER IF EXISTS trigger_subjects_updated_at ON public.subjects;
CREATE TRIGGER trigger_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. EXAMS TABLE (Strictly Optional Dimension)
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  target_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_exams_id_user_id UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_user_lower_name_active
  ON public.exams (user_id, lower(name))
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_exams_user_id
  ON public.exams (user_id);

DROP TRIGGER IF EXISTS trigger_exams_updated_at ON public.exams;
CREATE TRIGGER trigger_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. STUDY SESSIONS TABLE
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL,
  exam_id UUID,
  study_date DATE NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  target_questions INTEGER CHECK (target_questions >= 0),
  correct_questions INTEGER CHECK (correct_questions >= 0),
  wrong_questions INTEGER CHECK (wrong_questions >= 0),
  skipped_questions INTEGER CHECK (skipped_questions >= 0),
  notes TEXT,
  client_submission_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_non_negative_counts CHECK (
    (target_questions IS NULL OR target_questions >= 0) AND
    (correct_questions IS NULL OR correct_questions >= 0) AND
    (wrong_questions IS NULL OR wrong_questions >= 0) AND
    (skipped_questions IS NULL OR skipped_questions >= 0)
  ),
  CONSTRAINT fk_sessions_subject_ownership
    FOREIGN KEY (subject_id, user_id)
    REFERENCES public.subjects(id, user_id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_sessions_exam_ownership
    FOREIGN KEY (exam_id, user_id)
    REFERENCES public.exams(id, user_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date
  ON public.study_sessions (user_id, study_date DESC);

CREATE INDEX IF NOT EXISTS idx_study_sessions_subject
  ON public.study_sessions (subject_id);

CREATE INDEX IF NOT EXISTS idx_study_sessions_exam
  ON public.study_sessions (exam_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_study_sessions_user_client_submission_id
  ON public.study_sessions (user_id, client_submission_id)
  WHERE client_submission_id IS NOT NULL;

DROP TRIGGER IF EXISTS trigger_study_sessions_updated_at ON public.study_sessions;
CREATE TRIGGER trigger_study_sessions_updated_at
  BEFORE UPDATE ON public.study_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. NOTIFICATIONS TABLE (Alert Engine)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN (
    'accuracy_drop',
    'study_time_drop',
    'question_volume_drop',
    'consistency_drop',
    'general'
  )),
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  related_date DATE,
  alert_fingerprint TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, is_read)
  WHERE is_read = false;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_fingerprint
  ON public.notifications (user_id, alert_fingerprint)
  WHERE alert_fingerprint IS NOT NULL;

-- 8. NOTIFICATION PREFERENCES TABLE
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  email_enabled BOOLEAN NOT NULL DEFAULT false,
  accuracy_alerts BOOLEAN NOT NULL DEFAULT true,
  study_time_alerts BOOLEAN NOT NULL DEFAULT true,
  question_volume_alerts BOOLEAN NOT NULL DEFAULT true,
  consistency_alerts BOOLEAN NOT NULL DEFAULT true,
  accuracy_threshold_percent NUMERIC NOT NULL DEFAULT 8.0,
  study_time_threshold_percent NUMERIC NOT NULL DEFAULT 25.0,
  question_volume_threshold_percent NUMERIC NOT NULL DEFAULT 25.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER trigger_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 9. USER ONBOARDING TRIGGER
-- Automatically provisions profile and preferences for email/password and OAuth signups
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, timezone)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      'Aspirant'
    ),
    COALESCE(NEW.raw_user_meta_data->>'timezone', 'Asia/Kolkata')
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(
      EXCLUDED.display_name,
      public.profiles.display_name,
      'Aspirant'
    );

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 10. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Subjects Policies
DROP POLICY IF EXISTS "subjects_select_own" ON public.subjects;
CREATE POLICY "subjects_select_own" ON public.subjects FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_insert_own" ON public.subjects;
CREATE POLICY "subjects_insert_own" ON public.subjects FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_update_own" ON public.subjects;
CREATE POLICY "subjects_update_own" ON public.subjects FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "subjects_delete_own" ON public.subjects;
CREATE POLICY "subjects_delete_own" ON public.subjects FOR DELETE USING (auth.uid() = user_id);

-- Exams Policies
DROP POLICY IF EXISTS "exams_select_own" ON public.exams;
CREATE POLICY "exams_select_own" ON public.exams FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "exams_insert_own" ON public.exams;
CREATE POLICY "exams_insert_own" ON public.exams FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "exams_update_own" ON public.exams;
CREATE POLICY "exams_update_own" ON public.exams FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "exams_delete_own" ON public.exams;
CREATE POLICY "exams_delete_own" ON public.exams FOR DELETE USING (auth.uid() = user_id);

-- Study Sessions Policies
DROP POLICY IF EXISTS "study_sessions_select_own" ON public.study_sessions;
CREATE POLICY "study_sessions_select_own" ON public.study_sessions FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "study_sessions_insert_own" ON public.study_sessions;
CREATE POLICY "study_sessions_insert_own" ON public.study_sessions FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.subjects
    WHERE subjects.id = subject_id AND subjects.user_id = auth.uid()
  )
  AND (
    exam_id IS NULL OR EXISTS (
      SELECT 1 FROM public.exams
      WHERE exams.id = exam_id AND exams.user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "study_sessions_update_own" ON public.study_sessions;
CREATE POLICY "study_sessions_update_own" ON public.study_sessions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.subjects
    WHERE subjects.id = subject_id AND subjects.user_id = auth.uid()
  )
  AND (
    exam_id IS NULL OR EXISTS (
      SELECT 1 FROM public.exams
      WHERE exams.id = exam_id AND exams.user_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "study_sessions_delete_own" ON public.study_sessions;
CREATE POLICY "study_sessions_delete_own" ON public.study_sessions FOR DELETE USING (auth.uid() = user_id);

-- Notifications Policies
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications FOR DELETE USING (auth.uid() = user_id);

-- Notification Preferences Policies
DROP POLICY IF EXISTS "notification_preferences_select_own" ON public.notification_preferences;
CREATE POLICY "notification_preferences_select_own" ON public.notification_preferences FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notification_preferences_insert_own" ON public.notification_preferences;
CREATE POLICY "notification_preferences_insert_own" ON public.notification_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notification_preferences_update_own" ON public.notification_preferences;
CREATE POLICY "notification_preferences_update_own" ON public.notification_preferences FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
