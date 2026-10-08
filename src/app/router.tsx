import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/auth';
import { DashboardPage } from '@/pages/DashboardPage';
import { LogSessionPage } from '@/pages/LogSessionPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { InboxPage } from '@/pages/InboxPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Auth Pages
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { VerifyPage } from '@/features/auth/VerifyPage';
import { UpdatePasswordPage } from '@/features/auth/UpdatePasswordPage';
import { ROUTES } from '@/lib/constants';

export const router = createBrowserRouter(
  [
    {
      path: ROUTES.HOME,
      element: (
        <ErrorBoundary>
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        </ErrorBoundary>
      ),
      children: [
        {
          index: true,
          element: <Navigate to={ROUTES.DASHBOARD} replace />,
        },
        {
          path: 'dashboard',
          element: <DashboardPage />,
        },
        {
          path: 'log',
          element: <LogSessionPage />,
        },
        {
          path: 'analytics',
          element: <AnalyticsPage />,
        },
        {
          path: 'history',
          element: <HistoryPage />,
        },
        {
          path: 'inbox',
          element: <InboxPage />,
        },
        {
          path: 'profile',
          element: <ProfilePage />,
        },
        {
          path: 'settings',
          element: <SettingsPage />,
        },
      ],
    },
    // Public-Only Auth Routes (Redirects authenticated users to cockpit)
    {
      path: ROUTES.AUTH_LOGIN,
      element: (
        <ErrorBoundary>
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        </ErrorBoundary>
      ),
    },
    {
      path: ROUTES.AUTH_SIGNUP,
      element: (
        <ErrorBoundary>
          <PublicOnlyRoute>
            <SignupPage />
          </PublicOnlyRoute>
        </ErrorBoundary>
      ),
    },
    {
      path: ROUTES.AUTH_FORGOT_PASSWORD,
      element: (
        <ErrorBoundary>
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        </ErrorBoundary>
      ),
    },
    {
      path: ROUTES.AUTH_VERIFY,
      element: (
        <ErrorBoundary>
          <PublicOnlyRoute>
            <VerifyPage />
          </PublicOnlyRoute>
        </ErrorBoundary>
      ),
    },
    {
      path: ROUTES.AUTH_UPDATE_PASSWORD,
      element: (
        <ErrorBoundary>
          <UpdatePasswordPage />
        </ErrorBoundary>
      ),
    },
    // 404 Catch-all
    {
      path: '*',
      element: (
        <ErrorBoundary>
          <NotFoundPage />
        </ErrorBoundary>
      ),
    },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
    },
  }
);
