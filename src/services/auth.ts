import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { ServiceResult } from '@/types';
import { updateProfile } from './profile';

/**
 * Validates basic email formatting.
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  // Standard RFC 5322 simplified email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(trimmed);
}

/**
 * Detects the client's local IANA timezone from the browser runtime.
 * Fallback to 'Asia/Kolkata' (database default) if detection is unavailable.
 */
export function getClientTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Sanitizes and formats authentication errors into safe, human-readable messages.
 * Prevents account enumeration and hides raw database/network payloads.
 */
export function formatAuthError(error: unknown): string {
  if (!error) return 'Something went wrong. Please try again.';

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const msg = String((error as { message: unknown }).message).toLowerCase();

    if (
      msg.includes('invalid login credentials') ||
      msg.includes('invalid credentials') ||
      msg.includes('invalid email or password') ||
      msg.includes('incorrect email or password')
    ) {
      return 'Incorrect email or password.';
    }

    if (
      msg.includes('email not confirmed') ||
      msg.includes('email not verified') ||
      msg.includes('unverified')
    ) {
      return 'Please verify your email before signing in.';
    }

    if (
      msg.includes('user already registered') ||
      msg.includes('already registered') ||
      msg.includes('identity already exists')
    ) {
      return 'An account with this email already exists. Try signing in instead.';
    }

    if (
      msg.includes('invalid email') ||
      msg.includes('unable to validate email') ||
      msg.includes('email address is invalid')
    ) {
      return 'Enter a valid email address.';
    }

    if (
      msg.includes('rate limit') ||
      msg.includes('over_email_send_rate_limit') ||
      msg.includes('too many requests')
    ) {
      return 'Too many attempts. Please wait a few moments before trying again.';
    }

    if (
      msg.includes('password should be at least') ||
      msg.includes('weak_password') ||
      msg.includes('password is too short') ||
      msg.includes('security rules')
    ) {
      return 'Your password does not meet the required security rules.';
    }

    if (
      msg.includes('unsupported provider') ||
      msg.includes('provider is not enabled') ||
      (msg.includes('provider') && (msg.includes('not enabled') || msg.includes('disabled'))) ||
      msg.includes('oauth') ||
      msg.includes('google sign-in is temporarily unavailable')
    ) {
      return 'Google sign-in is temporarily unavailable. Please try email and password.';
    }


    if (
      msg.includes('network') ||
      msg.includes('failed to fetch') ||
      msg.includes('load failed') ||
      msg.includes('connect to the authentication')
    ) {
      return "We couldn't reach QTracker. Check your connection and try again.";
    }

    if (
      msg.includes('database and authentication service are not configured') ||
      msg.includes('not configured')
    ) {
      return 'Database and authentication service are not configured. Please check environment settings.';
    }

    if (
      msg.includes('token has expired') ||
      msg.includes('token is invalid') ||
      msg.includes('bad_jwt') ||
      msg.includes('otp expired')
    ) {
      return 'This verification or recovery link has expired. Please request a new one.';
    }
  }

  return 'Something went wrong. Please try again.';
}

export interface SignUpResult {
  user: SupabaseUser | null;
  session: Session | null;
  confirmationRequired: boolean;
}

export interface SignInResult {
  user: SupabaseUser;
  session: Session;
}

export interface OAuthSignInResult {
  url: string | null;
}

/**
 * Initiates Google OAuth authentication with Supabase.
 * Redirects the window to the Google consent screen if a valid OAuth URL is returned.
 */
export async function signInWithGoogle(
  redirectTo?: string
): Promise<ServiceResult<OAuthSignInResult>> {
  if (!isSupabaseConfigured()) {
    return {
      data: null,
      error: 'Database and authentication service are not configured.',
    };
  }

  const destination = redirectTo || `${window.location.origin}/dashboard`;

  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: destination,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      return { data: null, error: formatAuthError(error) };
    }

    if (data?.url) {
      // Preflight verification: probe URL to verify provider is active before navigating browser away
      try {
        const probeRes = await fetch(data.url, { redirect: 'manual' });
        if (probeRes.status >= 400) {
          const bodyText = await probeRes.text();
          if (
            bodyText.includes('provider is not enabled') ||
            bodyText.includes('Unsupported provider') ||
            bodyText.includes('validation_failed')
          ) {
            return {
              data: null,
              error:
                'Google sign-in is not yet enabled in your Supabase project. Please enable the Google provider in your Supabase Dashboard (Authentication → Providers → Google), or sign in with email and password.',
            };
          }
        }
      } catch {
        // Fallback gracefully to standard redirect if probe fails (e.g. in offline or mock test environment)
      }

      if (typeof window !== 'undefined' && window.location?.assign) {
        try {
          window.location.assign(data.url);
        } catch {
          // Fallback for mock environments
        }
      }
    }

    return { data: { url: data?.url ?? null }, error: null };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}


/**
 * Registers a new student account using Email and Password.
 * Passes display_name and timezone in user metadata so the database trigger
 * on_auth_user_created populates public.profiles automatically.
 */
export async function signUp(
  email: string,
  password: string,
  displayName?: string,
  timezone?: string
): Promise<ServiceResult<SignUpResult>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database and authentication service are not configured.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    return { data: null, error: 'Enter a valid email address.' };
  }

  if (!password || password.length < 6) {
    return { data: null, error: 'Your password does not meet the required security rules.' };
  }

  const cleanDisplayName = displayName?.trim() || 'Aspirant';
  if (cleanDisplayName.length > 50) {
    return { data: null, error: 'Display name cannot exceed 50 characters.' };
  }

  const resolvedTimezone = timezone?.trim() || getClientTimezone();

  try {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          display_name: cleanDisplayName,
          timezone: resolvedTimezone,
        },
      },
    });

    if (error) {
      return { data: null, error: formatAuthError(error) };
    }

    if (!data.user) {
      return {
        data: null,
        error: 'Unable to create account. Please verify your details and try again.',
      };
    }

    // In Supabase Auth, when email confirmation is required, session will be null.
    // Also, if the email already exists and email confirmations are enabled, Supabase
    // returns a user with empty identities to prevent user enumeration.
    if (data.user.identities && data.user.identities.length === 0) {
      return {
        data: null,
        error: 'An account with this email already exists. Try signing in instead.',
      };
    }


    const confirmationRequired = !data.session;

    // If a session was immediately established, ensure profile timezone and display name are set
    if (data.session && data.user) {
      try {
        await updateProfile(
          { displayName: cleanDisplayName, timezone: resolvedTimezone },
          data.user.id
        );
      } catch {
        // Non-blocking: database trigger handle_new_user already provided initial values
      }
    }

    return {
      data: {
        user: data.user,
        session: data.session,
        confirmationRequired,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}

/**
 * Authenticates an existing student with Email and Password.
 */
export async function signIn(
  email: string,
  password: string
): Promise<ServiceResult<SignInResult>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database and authentication service are not configured.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    return { data: null, error: 'Enter a valid email address.' };
  }

  if (!password) {
    return { data: null, error: 'Please enter your password.' };
  }


  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      return { data: null, error: formatAuthError(error) };
    }

    if (!data.user || !data.session) {
      return { data: null, error: 'Unable to establish an authenticated session.' };
    }

    return {
      data: {
        user: data.user,
        session: data.session,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}

/**
 * Signs out the current authenticated user and terminates the Supabase session.
 */
export async function signOut(): Promise<ServiceResult<void>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: null };
  }

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { data: null, error: formatAuthError(error) };
    }
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}

/**
 * Fetches the currently authenticated Supabase Auth user.
 */
export async function getCurrentUser(): Promise<SupabaseUser | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

/**
 * Fetches the active Supabase Auth session from the client.
 */
export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    if (error || !session) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

/**
 * Initiates the password recovery flow via email.
 * Always returns a privacy-preserving success message to prevent account enumeration.
 */
export async function resetPassword(
  email: string,
  redirectTo?: string
): Promise<ServiceResult<void>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Authentication service is not configured.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: redirectTo || `${window.location.origin}/update-password`,
    });

    if (error) {
      // If it's a rate limit error, inform the user
      const msg = error.message.toLowerCase();
      if (msg.includes('rate limit') || msg.includes('over_email_send_rate_limit')) {
        return { data: null, error: 'Too many requests. Please wait a few moments before trying again.' };
      }
      // For any other error, do not reveal account existence
    }

    return { data: null, error: null };
  } catch {
    return { data: null, error: null };
  }
}

/**
 * Updates the password for an authenticated user or during recovery.
 */
export async function updatePassword(password: string): Promise<ServiceResult<void>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Authentication service is not configured.' };
  }

  if (!password || password.length < 6) {
    return { data: null, error: 'Password must be at least 6 characters in length.' };
  }

  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { data: null, error: formatAuthError(error) };
    }
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}

/**
 * Resends the signup confirmation email for a pending account.
 */
export async function resendVerificationEmail(email: string): Promise<ServiceResult<void>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Authentication service is not configured.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }

  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });

    if (error) {
      return { data: null, error: formatAuthError(error) };
    }

    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatAuthError(err) };
  }
}
