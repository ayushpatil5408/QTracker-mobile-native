import { createContext, useContext } from 'react';
import type { User, ServiceResult } from '@/types';

export interface LocalAuthUser {
  id: string;
  email: string | null;
  user_metadata?: {
    display_name?: string;
    timezone?: string;
  };
}

export interface AuthContextValue {
  user: LocalAuthUser | null;
  profile: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  needsOnboarding: boolean;
  isLocked: boolean;
  completeOnboarding: (
    displayName: string,
    timezone: string
  ) => Promise<ServiceResult<User>>;
  refreshProfile: () => Promise<void>;
  lockApp: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<boolean>;
  signOut: () => Promise<ServiceResult<void>>;
}

export const defaultAuthContextValue: AuthContextValue = {
  user: null,
  profile: null,
  isLoading: false,
  isAuthenticated: false,
  needsOnboarding: false,
  isLocked: false,
  completeOnboarding: async () => ({
    data: null,
    error: 'Profile provider is not available in the current context.',
  }),
  refreshProfile: async () => {},
  lockApp: () => {},
  unlockWithPin: async () => false,
  unlockWithBiometrics: async () => false,
  signOut: async () => ({ data: null, error: null }),
};

export const AuthContext = createContext<AuthContextValue>(defaultAuthContextValue);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  return context || defaultAuthContextValue;
}
