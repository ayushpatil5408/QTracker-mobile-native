import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/DashboardPage';
import { LogSessionPage } from '@/pages/LogSessionPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { InboxPage } from '@/pages/InboxPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ROUTES } from '@/lib/constants';

function createTestRouter(initialEntries: string[]) {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <AppShell />,
        children: [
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
        element: <NotFoundPage />,
      },
    ],
    {
      initialEntries,
      future: {
        v7_relativeSplatPath: true,
      },
    }
  );
}

describe('QTracker Phase 1 Navigation & Shell Refinement', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });
  it('renders the refined Dashboard with contextual greeting and authoritative KPIs', () => {
    const router = createTestRouter([ROUTES.DASHBOARD]);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    // Contextual greeting heading
    expect(
      screen.getByRole('heading', { name: /good (morning|afternoon|evening), aspirant/i })
    ).toBeInTheDocument();

    // Verify 4 primary KPI metrics with truthful empty values
    expect(screen.getByText('Study Time')).toBeInTheDocument();
    expect(screen.getAllByText('0m').length).toBeGreaterThanOrEqual(1);

    expect(screen.getByText('Questions')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();

    expect(screen.getAllByText('Accuracy').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Target Completion')).toBeInTheDocument();
    expect(screen.getAllByText('N/A')).toHaveLength(2); // Accuracy and Target completion

    // Primary action
    expect(
      screen.getByRole('button', { name: /log study session/i })
    ).toBeInTheDocument();

    // Performance Trend section
    expect(screen.getByText('Performance Trend')).toBeInTheDocument();
    expect(screen.getByText(/no performance trend data/i)).toBeInTheDocument();

    // Recent activity & alerts sections
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.getByText('Performance Alerts')).toBeInTheDocument();
  });

  it('renders Log Session workspace distinguishing required vs optional parameters', async () => {
    const router = createTestRouter([ROUTES.LOG_SESSION]);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    expect(
      screen.getByRole('heading', { name: /log study session/i })
    ).toBeInTheDocument();

    // Required section
    expect(screen.getByText('Required Information')).toBeInTheDocument();
    expect(screen.getByLabelText(/study date \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/duration \(minutes\) \*/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText(/subject \*/i)).toBeInTheDocument();
    });

    // Optional section
    expect(screen.getByText('Optional Context & Question Outcomes')).toBeInTheDocument();
    expect(screen.getByText('Exam Association')).toBeInTheDocument();

    // Live session preview panel
    expect(screen.getByText('Session Preview')).toBeInTheDocument();
    expect(screen.getByText('Attempted Questions')).toBeInTheDocument();
    expect(screen.getByText('Accuracy Rate')).toBeInTheDocument();
  });

  it('renders Analytics page with dimension controls and empty chart frame', () => {
    const router = createTestRouter([ROUTES.ANALYTICS]);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    expect(
      screen.getByRole('heading', { name: /performance analytics/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/dimensions:/i)).toBeInTheDocument();
    expect(screen.getByText(/period accuracy & volume trajectory/i)).toBeInTheDocument();
  });

  it('renders History page audit ledger with table headers and empty state', async () => {
    const router = createTestRouter([ROUTES.HISTORY]);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    expect(screen.getByRole('heading', { name: /session history/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search notes or topics/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('No study history yet.')).toBeInTheDocument();
    });
  });

  it('renders Inbox page with severity filter chips and empty stream', async () => {
    const router = createTestRouter([ROUTES.INBOX]);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    expect(
      screen.getByRole('heading', { name: /performance inbox/i })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/no notifications in inbox/i)).toBeInTheDocument();
    });
  });

  it('renders Profile and Settings pages with preferences and thresholds', () => {
    const profileRouter = createTestRouter([ROUTES.PROFILE]);
    const { unmount } = render(
      <RouterProvider router={profileRouter} future={{ v7_startTransition: true }} />
    );
    expect(
      screen.getByRole('heading', { name: /academic profile/i })
    ).toBeInTheDocument();
    unmount();

    const settingsRouter = createTestRouter([ROUTES.SETTINGS]);
    render(
      <RouterProvider router={settingsRouter} future={{ v7_startTransition: true }} />
    );
    expect(
      screen.getByRole('heading', { name: /alert settings & preferences/i })
    ).toBeInTheDocument();
  });

  it('renders 404 NotFound page for invalid route paths', () => {
    const router = createTestRouter(['/invalid-unknown-route']);
    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /return to dashboard/i })
    ).toBeInTheDocument();
  });
});
