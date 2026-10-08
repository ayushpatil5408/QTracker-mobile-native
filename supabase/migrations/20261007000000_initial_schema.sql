-- ==============================================================================
-- QTRACKER INITIAL DATABASE MIGRATION
-- Source of Truth: QTracker Master PRD & Architecture Documentation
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
-- Directly maps to authenticated user identity in auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trigger for profiles.updated_at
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
  -- Composite constraint for cross-ownership enforcement
  CONSTRAINT uq_subjects_id_user_id UNIQUE (id, user_id)
);

-- Case-insensitive unique active subject per user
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
  -- Composite constraint for cross-ownership enforcement
  CONSTRAINT uq_exams_id_user_id UNIQUE (id, user_id)
);

-- Case-insensitive unique active exam per user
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Database-Level Cross-Ownership Constraints
  -- Mathematically guarantees a session cannot reference another user's subject or exam
  CONSTRAINT fk_sessions_subject_ownership
    FOREIGN KEY (subject_id, user_id)
    REFERENCES public.subjects(id, user_id)
    ON DELETE RESTRICT,

  CONSTRAINT fk_sessions_exam_ownership
    FOREIGN KEY (exam_id, user_id)
    REFERENCES public.exams(id, user_id)
    ON DELETE SET NULL
);

-- Critical performance indexes based on analytical query access patterns
CREATE INDEX IF NOT EXISTS idx_sessions_user_id
  ON public.study_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_date
  ON public.study_sessions (user_id, study_date DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_user_subject
  ON public.study_sessions (user_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_exam
  ON public.study_sessions (user_id, exam_id);

DROP TRIGGER IF EXISTS trigger_sessions_updated_at ON public.study_sessions;
CREATE TRIGGER trigger_sessions_updated_at
  BEFORE UPDATE ON public.study_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert')),
  related_date DATE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON public.notifications (user_id, read_at);

-- 8. NOTIFICATION PREFERENCES TABLE
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  accuracy_alerts BOOLEAN NOT NULL DEFAULT true,
  time_alerts BOOLEAN NOT NULL DEFAULT true,
  volume_alerts BOOLEAN NOT NULL DEFAULT true,
  consistency_alerts BOOLEAN NOT NULL DEFAULT true,
  push_enabled BOOLEAN NOT NULL DEFAULT false,
  email_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trigger_notif_prefs_updated_at ON public.notification_preferences;
CREATE TRIGGER trigger_notif_prefs_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 9. Automatic Profile & Preferences Creation on Signup Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, timezone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', 'Aspirant'),
    'Asia/Kolkata'
  )
  ON CONFLICT (id) DO NOTHING;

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

-- ==============================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Subjects Policies
CREATE POLICY "subjects_select_own"
  ON public.subjects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "subjects_insert_own"
  ON public.subjects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "subjects_update_own"
  ON public.subjects FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "subjects_delete_own"
  ON public.subjects FOR DELETE
  USING (auth.uid() = user_id);

-- Exams Policies
CREATE POLICY "exams_select_own"
  ON public.exams FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "exams_insert_own"
  ON public.exams FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "exams_update_own"
  ON public.exams FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "exams_delete_own"
  ON public.exams FOR DELETE
  USING (auth.uid() = user_id);

-- Study Sessions Policies (Enforcing both user isolation and cross-ownership)
CREATE POLICY "study_sessions_select_own"
  ON public.study_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "study_sessions_insert_own"
  ON public.study_sessions FOR INSERT
  WITH CHECK (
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

CREATE POLICY "study_sessions_update_own"
  ON public.study_sessions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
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

CREATE POLICY "study_sessions_delete_own"
  ON public.study_sessions FOR DELETE
  USING (auth.uid() = user_id);

-- Notifications Policies
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

-- Notification Preferences Policies
CREATE POLICY "notification_preferences_select_own"
  ON public.notification_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notification_preferences_insert_own"
  ON public.notification_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notification_preferences_update_own"
  ON public.notification_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
