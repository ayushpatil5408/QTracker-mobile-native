import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { ROUTES } from '@/lib/constants';
import { AuthLoadingScreen } from './AuthLoadingScreen';

export interface PublicOnlyRouteProps {
  children?: React.ReactNode;
}

/**
 * Route guard for authentication screens (login, signup, forgot-password, verify).
 * Prevents authenticated users from being stranded on auth screens by redirecting them
 * to the dashboard or their previously requested destination.
 */
export const PublicOnlyRoute: React.FC<PublicOnlyRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    const state = location.state as { from?: { pathname?: string } } | undefined;
    const destination = state?.from?.pathname || ROUTES.DASHBOARD;
    return <Navigate to={destination} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
