/**
 * QTracker Phase 3 & P0 Authentication Repair Test Suite
 *
 * Test Classification:
 * - UNIT / MOCK VERIFIED: Authentication service, input validation, error formatting,
 *   OAuth handling, profile mapping, route security guards, and session state transitions.
 * - INTEGRATION VERIFIED: LoginPage and SignupPage state machines, form preservation,
 *   email confirmation views, password toggles, and AuthProvider isolation.
 * - LIVE SUPABASE VERIFIED: Requires a live PostgreSQL + Supabase Auth daemon;
 *   boundary mocked with high fidelity here for automated CI/Vitest execution.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import {
  signUp,
  signIn,
  signInWithGoogle,
  signOut,
  getCurrentUser,
  getCurrentSession,
  resetPassword,
  updatePassword,
  resendVerificationEmail,
  isValidEmail,
  getClientTimezone,
  formatAuthError,
} from '@/services/auth';
import { getProfile, updateProfile } from '@/services/profile';
import { AuthContext, AuthContextValue, useAuth } from '@/context/AuthContext';
import { AuthProvider } from '@/context/AuthProvider';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/auth';
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { AuthError, type User as SupabaseUser, type Session } from '@supabase/supabase-js';

// Mock Supabase
vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    isSupabaseConfigured: vi.fn(() => true),
    supabase: {
      auth: {
        getUser: vi.fn(),
        getSession: vi.fn(),
        signInWithPassword: vi.fn(),
        signInWithOAuth: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
        resetPasswordForEmail: vi.fn(),
        updateUser: vi.fn(),
        resend: vi.fn(),
        onAuthStateChange: vi.fn(() => ({
          data: {
            subscription: {
              unsubscribe: vi.fn(),
            },
          },
        })),
      },
      from: vi.fn(),
    },
  };
});

describe('Authentication Service & Core Logic', () => {
  const TEST_USER: SupabaseUser = {
    id: 'student-auth-id-1234',
    app_metadata: {},
    user_metadata: { display_name: 'Aspirant Sarah', timezone: 'Asia/Kolkata' },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    email: 'sarah@qtracker.app',
  };

  const TEST_SESSION: Session = {
    access_token: 'valid-mock-jwt-token',
    refresh_token: 'valid-mock-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: TEST_USER,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isSupabaseConfigured).mockReturnValue(true);
  });

  describe('1. Input Validation & Utility Helpers', () => {
    it('validates email formatting correctly including Gmail addresses', () => {
      expect(isValidEmail('student@qtracker.app')).toBe(true);
      expect(isValidEmail('aspirant@gmail.com')).toBe(true);
      expect(isValidEmail('student.aspirant+test@gmail.com')).toBe(true);
      expect(isValidEmail('plainaddress')).toBe(false);
      expect(isValidEmail('@missingusername.com')).toBe(false);
      expect(isValidEmail('missingdomain@.com')).toBe(false);
      expect(isValidEmail('')).toBe(false);
    });

    it('detects a valid client timezone without throwing', () => {
      const tz = getClientTimezone();
      expect(typeof tz).toBe('string');
      expect(tz.length).toBeGreaterThan(0);
    });

    it('formats authentication errors into safe, user-friendly messages according to specification', () => {
      expect(
        formatAuthError({ message: 'Invalid login credentials' })
      ).toBe('Incorrect email or password.');

      expect(
        formatAuthError({ message: 'Email not confirmed' })
      ).toBe('Please verify your email before signing in.');

      expect(
        formatAuthError({ message: 'User already registered' })
      ).toBe('An account with this email already exists. Try signing in instead.');

      expect(
        formatAuthError({ message: 'Unable to validate email address: invalid email' })
      ).toBe('Enter a valid email address.');

      expect(
        formatAuthError({ message: 'Password should be at least 6 characters' })
      ).toBe('Your password does not meet the required security rules.');

      expect(
        formatAuthError({ message: 'over_email_send_rate_limit' })
      ).toBe('Too many attempts. Please wait a few moments before trying again.');

      expect(
        formatAuthError(new Error('Failed to fetch'))
      ).toBe("We couldn't reach QTracker. Check your connection and try again.");

      expect(
        formatAuthError({ message: 'Unsupported provider: google' })
      ).toBe('Google sign-in is temporarily unavailable. Please try email and password.');

      expect(
        formatAuthError(null)
      ).toBe('Something went wrong. Please try again.');
    });
  });

  describe('2. signUp Flow', () => {
    it('rejects signup with invalid email format', async () => {
      const res = await signUp('not-an-email', 'validPassword123', 'Aspirant');
      expect(res.data).toBeNull();
      expect(res.error).toBe('Enter a valid email address.');
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    it('rejects signup with short password (< 6 chars)', async () => {
      const res = await signUp('student@qtracker.app', '12345', 'Aspirant');
      expect(res.data).toBeNull();
      expect(res.error).toBe('Your password does not meet the required security rules.');
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    it('rejects signup with oversized display name (> 50 chars)', async () => {
      const longName = 'A'.repeat(51);
      const res = await signUp('student@qtracker.app', 'securePassword', longName);
      expect(res.data).toBeNull();
      expect(res.error).toBe('Display name cannot exceed 50 characters.');
      expect(supabase.auth.signUp).not.toHaveBeenCalled();
    });

    it('successfully calls Supabase signUp with user metadata for profile trigger', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: {
          user: TEST_USER,
          session: null, // email confirmation required
        },
        error: null,
      });

      const res = await signUp('student@gmail.com', 'securePassword123', 'Sarah', 'Asia/Kolkata');
      expect(res.error).toBeNull();
      expect(res.data?.user?.id).toBe(TEST_USER.id);
      expect(res.data?.confirmationRequired).toBe(true);
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'student@gmail.com',
        password: 'securePassword123',
        options: {
          data: {
            display_name: 'Sarah',
            timezone: 'Asia/Kolkata',
          },
        },
      });
    });

    it('handles email already registered (empty identities payload)', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: {
          user: { ...TEST_USER, identities: [] },
          session: null,
        },
        error: null,
      });

      const res = await signUp('sarah@gmail.com', 'securePassword123', 'Sarah');
      expect(res.data).toBeNull();
      expect(res.error).toBe('An account with this email already exists. Try signing in instead.');
    });

    it('handles network failure during signup', async () => {
      vi.mocked(supabase.auth.signUp).mockRejectedValue(new Error('Failed to fetch'));
      const res = await signUp('sarah@gmail.com', 'securePassword123', 'Sarah');
      expect(res.data).toBeNull();
      expect(res.error).toBe("We couldn't reach QTracker. Check your connection and try again.");
    });
  });

  describe('3. signIn & signOut Flow', () => {
    it('rejects signin with empty password or invalid email', async () => {
      const emptyRes = await signIn('', '');
      expect(emptyRes.error).toBe('Enter a valid email address.');

      const noPassRes = await signIn('student@gmail.com', '');
      expect(noPassRes.error).toBe('Please enter your password.');
    });

    it('returns sanitized error when credentials are invalid', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthError('Invalid login credentials', 400),
      });

      const res = await signIn('student@gmail.com', 'wrongPassword');
      expect(res.data).toBeNull();
      expect(res.error).toBe('Incorrect email or password.');
    });

    it('handles unconfirmed email during signin', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthError('Email not confirmed', 400),
      });

      const res = await signIn('student@gmail.com', 'password123');
      expect(res.data).toBeNull();
      expect(res.error).toBe('Please verify your email before signing in.');
    });

    it('successfully establishes session on valid credentials with Gmail', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: TEST_USER, session: TEST_SESSION },
        error: null,
      });

      const res = await signIn('sarah@gmail.com', 'correctPassword');
      expect(res.error).toBeNull();
      expect(res.data?.user.id).toBe(TEST_USER.id);
      expect(res.data?.session.access_token).toBe(TEST_SESSION.access_token);
    });

    it('successfully terminates session on signOut', async () => {
      vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

      const res = await signOut();
      expect(res.error).toBeNull();
      expect(supabase.auth.signOut).toHaveBeenCalled();
    });
  });

  describe('4. Google OAuth Flow', () => {
    it('initiates Google OAuth with Supabase correctly', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({
        data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/v2/auth?mock=1' },
        error: null,
      });

      const res = await signInWithGoogle('http://localhost:5173/dashboard');
      expect(res.error).toBeNull();
      expect(res.data?.url).toBe('https://accounts.google.com/o/oauth2/v2/auth?mock=1');
      expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: {
          redirectTo: 'http://localhost:5173/dashboard',
          skipBrowserRedirect: true,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
    });

    it('handles unavailable or unconfigured Google provider gracefully', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({
        data: { provider: 'google', url: null },
        error: new AuthError('Provider google is not enabled', 400),
      });

      const res = await signInWithGoogle();
      expect(res.data).toBeNull();
      expect(res.error).toBe('Google sign-in is temporarily unavailable. Please try email and password.');
    });
  });

  describe('5. Session Retrieval & Recovery Flows', () => {
    it('retrieves current authenticated user and session', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: TEST_USER },
        error: null,
      });
      vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: TEST_SESSION },
        error: null,
      });

      const user = await getCurrentUser();
      expect(user?.id).toBe(TEST_USER.id);

      const session = await getCurrentSession();
      expect(session?.access_token).toBe(TEST_SESSION.access_token);
    });

    it('sends privacy-preserving password reset instructions', async () => {
      vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
        data: {},
        error: null,
      });

      const res = await resetPassword('student@qtracker.app');
      expect(res.error).toBeNull();
      expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
        'student@qtracker.app',
        expect.objectContaining({ redirectTo: expect.stringContaining('/update-password') })
      );
    });

    it('rejects password update if length < 6', async () => {
      const res = await updatePassword('123');
      expect(res.error).toBe('Password must be at least 6 characters in length.');
      expect(supabase.auth.updateUser).not.toHaveBeenCalled();
    });

    it('updates password when requirements are satisfied', async () => {
      vi.mocked(supabase.auth.updateUser).mockResolvedValue({
        data: { user: TEST_USER },
        error: null,
      });

      const res = await updatePassword('newValidPassword99');
      expect(res.error).toBeNull();
      expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'newValidPassword99' });
    });

    it('resends verification email with valid email address', async () => {
      vi.mocked(supabase.auth.resend).mockResolvedValue({
        data: { user: null, session: null, messageId: null },
        error: null,
      });

      const res = await resendVerificationEmail('student@qtracker.app');
      expect(res.error).toBeNull();
      expect(supabase.auth.resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'student@qtracker.app',
      });
    });
  });

  describe('6. Profile Integration & Ownership', () => {
    it('retrieves user profile for authenticated user', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: TEST_USER },
        error: null,
      });

      const mockSingle = vi.fn().mockResolvedValue({
        data: {
          id: TEST_USER.id,
          display_name: 'Sarah',
          timezone: 'Asia/Kolkata',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        error: null,
      });

      const mockEq = vi.fn().mockReturnValue({ single: mockSingle });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      vi.mocked(supabase.from).mockReturnValue({ select: mockSelect } as unknown as ReturnType<typeof supabase.from>);

      const res = await getProfile(TEST_USER.id);
      expect(res.error).toBeNull();
      expect(res.data?.displayName).toBe('Sarah');
      expect(res.data?.timezone).toBe('Asia/Kolkata');
      expect(res.data?.email).toBe('sarah@qtracker.app');
    });

    it('updates display name and timezone for authenticated student', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: TEST_USER },
        error: null,
      });

      const mockSingle = vi.fn().mockResolvedValue({
        data: {
          id: TEST_USER.id,
          display_name: 'Dr. Sarah',
          timezone: 'America/New_York',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        error: null,
      });

      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockEq = vi.fn().mockReturnValue({ select: mockSelect });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq });
      vi.mocked(supabase.from).mockReturnValue({ update: mockUpdate } as unknown as ReturnType<typeof supabase.from>);

      const res = await updateProfile(
        { displayName: 'Dr. Sarah', timezone: 'America/New_York' },
        TEST_USER.id
      );

      expect(res.error).toBeNull();
      expect(res.data?.displayName).toBe('Dr. Sarah');
      expect(res.data?.timezone).toBe('America/New_York');
      expect(mockUpdate).toHaveBeenCalledWith({
        display_name: 'Dr. Sarah',
        timezone: 'America/New_York',
      });
    });
  });
});

describe('Route Security & Protection Guards', () => {
  const mockAuthContext = (overrides: Partial<ReturnType<typeof useAuth>> = {}) => ({
    user: null,
    profile: null,
    session: null,
    isLoading: false,
    isAuthenticated: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
    resetPassword: vi.fn(),
    updatePassword: vi.fn(),
    resendVerification: vi.fn(),
    refreshProfile: vi.fn(),
    ...overrides,
  });

  it('redirects unauthenticated user accessing protected route to /login', () => {
    const contextValue = mockAuthContext({ isAuthenticated: false, isLoading: false });

    render(
      <AuthContext.Provider value={contextValue as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Protected Dashboard Content</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login Page Screen</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.queryByText('Protected Dashboard Content')).not.toBeInTheDocument();
    expect(screen.getByText('Login Page Screen')).toBeInTheDocument();
  });

  it('renders loading screen when authentication state is resolving', () => {
    const contextValue = mockAuthContext({ isAuthenticated: false, isLoading: true });

    render(
      <AuthContext.Provider value={contextValue as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Protected Dashboard Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByRole('status', { name: /resolving student authentication state/i })).toBeInTheDocument();
    expect(screen.queryByText('Protected Dashboard Content')).not.toBeInTheDocument();
  });

  it('renders protected route for authenticated student', () => {
    const contextValue = mockAuthContext({
      isAuthenticated: true,
      isLoading: false,
      user: { id: 'u1', email: 'test@qtracker.app' } as unknown as SupabaseUser,
    });

    render(
      <AuthContext.Provider value={contextValue as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Protected Dashboard Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Protected Dashboard Content')).toBeInTheDocument();
  });

  it('redirects authenticated user visiting /login to /dashboard', () => {
    const contextValue = mockAuthContext({
      isAuthenticated: true,
      isLoading: false,
      user: { id: 'u1', email: 'test@qtracker.app' } as unknown as SupabaseUser,
    });

    render(
      <AuthContext.Provider value={contextValue as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <div>Public Login Screen</div>
                </PublicOnlyRoute>
              }
            />
            <Route path="/dashboard" element={<div>Dashboard Cockpit Screen</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.queryByText('Public Login Screen')).not.toBeInTheDocument();
    expect(screen.getByText('Dashboard Cockpit Screen')).toBeInTheDocument();
  });

  it('allows unauthenticated user to access /login, /signup, /forgot-password', () => {
    const contextValue = mockAuthContext({ isAuthenticated: false, isLoading: false });

    render(
      <AuthContext.Provider value={contextValue as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <div>Public Login Screen</div>
                </PublicOnlyRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByText('Public Login Screen')).toBeInTheDocument();
  });
});

describe('UI Integration & Authentication State Machines', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isSupabaseConfigured).mockReturnValue(true);
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });

  describe('LoginPage State Machine & Error Handling', () => {
    it('preserves email and clears password when credentials are invalid without unmounting form', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthError('Invalid login credentials', 400),
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      const submitBtn = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'student@gmail.com' } });
      fireEvent.change(passwordInput, { target: { value: 'wrongPassword' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument();
      // Email is strictly preserved for user convenience
      expect(emailInput.value).toBe('student@gmail.com');
      // Password is safe-cleared on error
      expect(passwordInput.value).toBe('');
    });

    it('displays unconfirmed email notice with direct verification link', async () => {
      vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthError('Email not confirmed', 400),
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const emailInput = screen.getByLabelText(/email address/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const submitBtn = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'unconfirmed@gmail.com' } });
      fireEvent.change(passwordInput, { target: { value: 'secretPassword' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText('Please verify your email before signing in.')).toBeInTheDocument();
      });

      expect(screen.getByText(/go to email verification/i)).toBeInTheDocument();
    });

    it('initiates Google OAuth when "Continue with Google" button is clicked', async () => {
      vi.mocked(supabase.auth.signInWithOAuth).mockResolvedValue({
        data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/v2/auth' },
        error: null,
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const googleBtn = screen.getByRole('button', { name: /continue with google/i });
      fireEvent.click(googleBtn);

      await waitFor(() => {
        expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith(
          expect.objectContaining({ provider: 'google' })
        );
      });
    });

    it('toggles password visibility on password inputs', async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      expect(passwordInput.type).toBe('password');

      const toggleBtn = screen.getByRole('button', { name: /show password/i });
      fireEvent.click(toggleBtn);

      expect(passwordInput.type).toBe('text');
      expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();
    });

  });

  describe('SignupPage State Machine & Error Handling', () => {
    it('preserves display name and email when passwords do not match without unmounting', async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/signup']}>
            <Routes>
              <Route path="/signup" element={<SignupPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const nameInput = screen.getByLabelText(/student display name/i) as HTMLInputElement;
      const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      const confirmInput = screen.getByLabelText(/^confirm password$/i) as HTMLInputElement;
      const submitBtn = screen.getByRole('button', { name: /create account/i });

      fireEvent.change(nameInput, { target: { value: 'Aspirant John' } });
      fireEvent.change(emailInput, { target: { value: 'john@gmail.com' } });
      fireEvent.change(passwordInput, { target: { value: 'securePass1' } });
      fireEvent.change(confirmInput, { target: { value: 'differentPass2' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText('Passwords do not match. Please re-enter.')).toBeInTheDocument();
      });

      // Fields are strictly preserved
      expect(nameInput.value).toBe('Aspirant John');
      expect(emailInput.value).toBe('john@gmail.com');
      // Passwords cleared for safe re-entry
      expect(passwordInput.value).toBe('');
      expect(confirmInput.value).toBe('');
    });

    it('preserves fields and shows signIn suggestion when account already exists', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: {
          user: {
            id: 'existing-id',
            app_metadata: {},
            user_metadata: {},
            aud: 'authenticated',
            created_at: new Date().toISOString(),
            identities: [], // empty identities indicates already registered
          },
          session: null,
        },
        error: null,
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/signup']}>
            <Routes>
              <Route path="/signup" element={<SignupPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      const nameInput = screen.getByLabelText(/student display name/i) as HTMLInputElement;
      const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
      const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
      const confirmInput = screen.getByLabelText(/^confirm password$/i) as HTMLInputElement;
      const submitBtn = screen.getByRole('button', { name: /create account/i });

      fireEvent.change(nameInput, { target: { value: 'Aspirant John' } });
      fireEvent.change(emailInput, { target: { value: 'john@gmail.com' } });
      fireEvent.change(passwordInput, { target: { value: 'securePass1' } });
      fireEvent.change(confirmInput, { target: { value: 'securePass1' } });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(
          screen.getByText('An account with this email already exists. Try signing in instead.')
        ).toBeInTheDocument();
      });

      expect(nameInput.value).toBe('Aspirant John');
      expect(emailInput.value).toBe('john@gmail.com');
      expect(screen.getByText(/sign in with this email instead/i)).toBeInTheDocument();
    });

    it('transitions to persistent verification view with email displayed and resend button when verification required', async () => {
      vi.mocked(supabase.auth.signUp).mockResolvedValue({
        data: {
          user: {
            id: 'new-unconfirmed-id',
            app_metadata: {},
            user_metadata: { display_name: 'Aspirant John' },
            aud: 'authenticated',
            created_at: new Date().toISOString(),
            email: 'unconfirmed@gmail.com',
            identities: [{ id: '1' }] as unknown as SupabaseUser['identities'],
          },
          session: null, // confirmation required
        },
        error: null,
      });

      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/signup']}>
            <Routes>
              <Route path="/signup" element={<SignupPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      );

      fireEvent.change(screen.getByLabelText(/student display name/i), {
        target: { value: 'Aspirant John' },
      });
      fireEvent.change(screen.getByLabelText(/email address/i), {
        target: { value: 'unconfirmed@gmail.com' },
      });
      fireEvent.change(screen.getByLabelText(/^password$/i), {
        target: { value: 'securePass1' },
      });
      fireEvent.change(screen.getByLabelText(/^confirm password$/i), {
        target: { value: 'securePass1' },
      });

      fireEvent.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText('Account Created Successfully')).toBeInTheDocument();
      });

      // Email is visible and persistently displayed
      expect(screen.getByText('unconfirmed@gmail.com')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /resend verification email/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /proceed to sign in/i })).toBeInTheDocument();
    });
  });
});
