import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { initDatabase } from '@/db';
import { LOCAL_USER_ID } from '@/data/repositories';
import { getProfile, upsertProfile } from '@/services/profile';
import { evaluateAndNotifyLocalAlerts } from '@/services/localNotifications';
import {
  isAppLockEnabled,
  verifyPin,
  authenticateWithBiometrics,
  isBiometricEnabled,
  getLockTimeoutSeconds,
} from '@/services/appLock';
import type { User, ServiceResult } from '@/types';
import {
  AuthContext,
  type AuthContextValue,
  type LocalAuthUser,
} from './authContextDef';

export interface AuthProviderProps {
  children: React.ReactNode;
}

export const LocalProfileProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [profile, setProfile] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const backgroundedAtRef = useRef<number | null>(null);

  const loadLocalState = useCallback(async () => {
    try {
      await initDatabase();
      const [profileRes, lockEnabled] = await Promise.all([
        getProfile(),
        isAppLockEnabled(),
      ]);

      if (profileRes.data) {
        setProfile(profileRes.data);
        setIsLocked(lockEnabled);
      } else {
        setProfile(null);
        setIsLocked(false);
      }
    } catch (err) {
      console.error('QTracker: failed to initialize local database:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLocalState();
  }, [loadLocalState]);

  // Listen to native app state changes for background auto-lock
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapacitorApp.addListener(
      'appStateChange',
      async ({ isActive }) => {
        if (!isActive) {
          backgroundedAtRef.current = Date.now();
          return;
        }

        const backgroundedAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (!backgroundedAt) return;

        const [lockEnabled, timeoutSeconds] = await Promise.all([
          isAppLockEnabled(),
          getLockTimeoutSeconds(),
        ]);

        if (lockEnabled) {
          const elapsedSeconds = (Date.now() - backgroundedAt) / 1000;
          if (elapsedSeconds >= timeoutSeconds) {
            setIsLocked(true);
          }
        }
        void evaluateAndNotifyLocalAlerts();
      }
    );

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await getProfile();
    if (res.data) {
      setProfile(res.data);
    } else {
      setProfile(null);
    }
  }, []);

  const completeOnboarding = useCallback(
    async (displayName: string, timezone: string): Promise<ServiceResult<User>> => {
      const res = await upsertProfile({ displayName, timezone });
      if (res.data) {
        setProfile(res.data);
        setIsLocked(false);
      }
      return res;
    },
    []
  );

  const lockApp = useCallback(() => {
    setIsLocked(true);
  }, []);

  const unlockWithPin = useCallback(async (pin: string): Promise<boolean> => {
    const valid = await verifyPin(pin);
    if (valid) {
      setIsLocked(false);
    }
    return valid;
  }, []);

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    const enabled = await isBiometricEnabled();
    if (!enabled) return false;
    const ok = await authenticateWithBiometrics();
    if (ok) {
      setIsLocked(false);
    }
    return ok;
  }, []);

  const signOut = useCallback(async (): Promise<ServiceResult<void>> => {
    const lockEnabled = await isAppLockEnabled();
    if (lockEnabled) {
      setIsLocked(true);
    }
    return { data: null, error: null };
  }, []);

  const user = useMemo<LocalAuthUser | null>(() => {
    if (!profile) return null;
    return {
      id: LOCAL_USER_ID,
      email: null,
      user_metadata: {
        display_name: profile.displayName,
        timezone: profile.timezone,
      },
    };
  }, [profile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      isLoading,
      isAuthenticated: Boolean(profile) && !isLocked,
      needsOnboarding: !isLoading && !profile,
      isLocked,
      completeOnboarding,
      refreshProfile,
      lockApp,
      unlockWithPin,
      unlockWithBiometrics,
      signOut,
    }),
    [
      user,
      profile,
      isLoading,
      isLocked,
      completeOnboarding,
      refreshProfile,
      lockApp,
      unlockWithPin,
      unlockWithBiometrics,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const AuthProvider = LocalProfileProvider;
