import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { LocalProfileProvider } from '@/context/AuthProvider';
import { ProtectedRoute } from '@/components/auth';
import { clearPin, setAppLockEnabled, setPin } from '@/services/appLock';

describe('Local Profile, Onboarding & App Lock (Phase 3)', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
    await clearPin();
  });

  afterEach(async () => {
    await clearPin();
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('shows onboarding on first launch when no local profile exists', async () => {
    render(
      <MemoryRouter>
        <LocalProfileProvider>
          <ProtectedRoute>
            <div>Cockpit Content</div>
          </ProtectedRoute>
        </LocalProfileProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome to QTracker')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/your name/i), {
      target: { value: 'Ayush' },
    });
    fireEvent.click(screen.getByRole('button', { name: /enter cockpit/i }));

    await waitFor(() => {
      expect(screen.getByText('Cockpit Content')).toBeInTheDocument();
    });
  });

  it('shows App Lock screen when PIN lock is enabled and unlocks with valid PIN', async () => {
    const { upsertProfile } = await import('@/services/profile');
    await upsertProfile({ displayName: 'Ayush', timezone: 'Asia/Kolkata' });
    await setPin('1234');
    await setAppLockEnabled(true);

    render(
      <MemoryRouter>
        <LocalProfileProvider>
          <ProtectedRoute>
            <div>Cockpit Content</div>
          </ProtectedRoute>
        </LocalProfileProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('QTracker Locked')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '4' }));

    await waitFor(() => {
      expect(screen.getByText('Cockpit Content')).toBeInTheDocument();
    });
  });
});
