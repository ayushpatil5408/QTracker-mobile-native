import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { AuthLoadingScreen } from './AuthLoadingScreen';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { AppLockScreen } from '@/features/lock/AppLockScreen';

export interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isLoading, needsOnboarding, isLocked } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (needsOnboarding) {
    return <OnboardingScreen />;
  }

  if (isLocked) {
    return <AppLockScreen />;
  }

  return <>{children}</>;
};
