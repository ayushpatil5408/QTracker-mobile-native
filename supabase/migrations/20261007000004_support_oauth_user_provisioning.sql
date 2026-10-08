-- ============================================================================
-- Migration: 20261007000004_support_oauth_user_provisioning.sql
-- Description: Enhance handle_new_user() trigger function to safely extract
--              display name and timezone from OAuth metadata (e.g. Google full_name)
--              in addition to standard email signup metadata.
-- Phase: P0 Authentication Repair & Google OAuth
-- ============================================================================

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
    COALESCE(
      NEW.raw_user_meta_data->>'timezone',
      'Asia/Kolkata'
    )
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
