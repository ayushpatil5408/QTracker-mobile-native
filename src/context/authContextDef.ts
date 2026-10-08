import { createContext, useContext } from 'react';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import type { User, ServiceResult } from '@/types';
import type { SignInResult, SignUpResult } from '@/services/auth';

export interface AuthContextValue {
  user: SupabaseUser | null;
  profile: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<ServiceResult<SignInResult>>;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
    timezone?: string
  ) => Promise<ServiceResult<SignUpResult>>;
  signInWithGoogle: (redirectTo?: string) => Promise<ServiceResult<{ url: string | null }>>;
  signOut: () => Promise<ServiceResult<void>>;
  resetPassword: (email: string, redirectTo?: string) => Promise<ServiceResult<void>>;
  updatePassword: (password: string) => Promise<ServiceResult<void>>;
  resendVerification: (email: string) => Promise<ServiceResult<void>>;
  refreshProfile: () => Promise<void>;
}

export const defaultAuthContextValue: AuthContextValue = {
  user: null,
  profile: null,
  session: null,
  isLoading: false,
  isAuthenticated: false,
  signIn: async () => ({
    data: null,
    error: 'Authentication provider is not available in the current context.',
  }),
  signUp: async () => ({
    data: null,
    error: 'Authentication provider is not available in the current context.',
  }),
  signInWithGoogle: async () => ({
    data: null,
    error: 'Authentication provider is not available in the current context.',
  }),
  signOut: async () => ({ data: null, error: null }),
  resetPassword: async () => ({ data: null, error: null }),
  updatePassword: async () => ({ data: null, error: null }),
  resendVerification: async () => ({ data: null, error: null }),
  refreshProfile: async () => {},
};

export const AuthContext = createContext<AuthContextValue>(defaultAuthContextValue);

/**
 * Custom hook providing access to QTracker authentication state.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  return context || defaultAuthContextValue;
}
