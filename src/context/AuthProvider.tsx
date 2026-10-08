import React, { useEffect, useState, useCallback, useMemo } from 'react';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { User, ServiceResult } from '@/types';
import {
  signIn as serviceSignIn,
  signUp as serviceSignUp,
  signInWithGoogle as serviceSignInWithGoogle,
  signOut as serviceSignOut,
  resetPassword as serviceResetPassword,
  updatePassword as serviceUpdatePassword,
  resendVerificationEmail as serviceResendVerification,
  SignInResult,
  SignUpResult,
} from '@/services/auth';
import { getProfile } from '@/services/profile';
import { AuthContext, AuthContextValue } from './authContextDef';

export interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<User | null>(null);
  // isLoading strictly denotes initial session resolution on startup.
  // Action mutations (signing in/up) must NOT toggle isLoading to prevent
  // unmounting public/auth routes and destroying local form state.
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchProfileForUser = useCallback(async (userId: string) => {
    try {
      const res = await getProfile(userId);
      if (res.data) {
        setProfile(res.data);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await fetchProfileForUser(user.id);
    }
  }, [user?.id, fetchProfileForUser]);

  useEffect(() => {
    let isMounted = true;

    if (!isSupabaseConfigured()) {
      setIsLoading(false);
      return;
    }

    // 1. Initial cached session resolution
    supabase.auth
      .getSession()
      .then(async ({ data: { session: initialSession }, error }) => {
        if (!isMounted) return;

        if (!error && initialSession) {
          setSession(initialSession);
          setUser(initialSession.user);
          if (initialSession.user) {
            await fetchProfileForUser(initialSession.user.id);
          }
        }
      })
      .catch((err) => {
        console.error('QTracker Auth: initial session retrieval failed:', err);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    // 2. Official Supabase Auth state change listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!isMounted) return;

      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        await fetchProfileForUser(newSession.user.id);
      } else {
        setProfile(null);
      }

      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfileForUser]);

  const handleSignIn = useCallback(
    async (email: string, password: string): Promise<ServiceResult<SignInResult>> => {
      const res = await serviceSignIn(email, password);
      if (res.data) {
        setUser(res.data.user);
        setSession(res.data.session);
        await fetchProfileForUser(res.data.user.id);
      }
      return res;
    },
    [fetchProfileForUser]
  );

  const handleSignUp = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string,
      timezone?: string
    ): Promise<ServiceResult<SignUpResult>> => {
      const res = await serviceSignUp(email, password, displayName, timezone);
      if (res.data?.session && res.data.user) {
        setUser(res.data.user);
        setSession(res.data.session);
        await fetchProfileForUser(res.data.user.id);
      }
      return res;
    },
    [fetchProfileForUser]
  );

  const handleSignInWithGoogle = useCallback(
    async (redirectTo?: string): Promise<ServiceResult<{ url: string | null }>> => {
      return serviceSignInWithGoogle(redirectTo);
    },
    []
  );

  const handleSignOut = useCallback(async (): Promise<ServiceResult<void>> => {
    const res = await serviceSignOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    return res;
  }, []);


  const handleResetPassword = useCallback(
    async (email: string, redirectTo?: string): Promise<ServiceResult<void>> => {
      return serviceResetPassword(email, redirectTo);
    },
    []
  );

  const handleUpdatePassword = useCallback(
    async (password: string): Promise<ServiceResult<void>> => {
      return serviceUpdatePassword(password);
    },
    []
  );

  const handleResendVerification = useCallback(
    async (email: string): Promise<ServiceResult<void>> => {
      return serviceResendVerification(email);
    },
    []
  );

  const isAuthenticated = Boolean(user && session);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      session,
      isLoading,
      isAuthenticated,
      signIn: handleSignIn,
      signUp: handleSignUp,
      signInWithGoogle: handleSignInWithGoogle,
      signOut: handleSignOut,
      resetPassword: handleResetPassword,
      updatePassword: handleUpdatePassword,
      resendVerification: handleResendVerification,
      refreshProfile,
    }),
    [
      user,
      profile,
      session,
      isLoading,
      isAuthenticated,
      handleSignIn,
      handleSignUp,
      handleSignInWithGoogle,
      handleSignOut,
      handleResetPassword,
      handleUpdatePassword,
      handleResendVerification,
      refreshProfile,
    ]
  );


  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
