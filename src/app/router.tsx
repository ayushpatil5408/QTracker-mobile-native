import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { ProtectedRoute } from '@/components/auth';
import { DashboardPage } from '@/pages/DashboardPage';
import { LogSessionPage } from '@/pages/LogSessionPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { InboxPage } from '@/pages/InboxPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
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
