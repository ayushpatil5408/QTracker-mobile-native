import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { AppShell } from '@/components/layout/AppShell';
import { Dialog } from '@/components/ui/Dialog';

let capturedBackHandler: ((event: { canGoBack: boolean }) => void) | undefined;

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(
      (eventName: string, cb: (event: { canGoBack: boolean }) => void) => {
        if (eventName === 'backButton') {
          capturedBackHandler = cb;
        }
        return Promise.resolve({ remove: vi.fn() });
      }
    ),
    minimizeApp: vi.fn(() => Promise.resolve()),
  },
}));

describe('AppShell Android Back Button vs Closing Overlays', () => {
  afterEach(() => {
    capturedBackHandler = undefined;
    vi.restoreAllMocks();
  });

  it('first back press closes open overlay and quick second press navigates back without targeting closing overlay', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    const OverlayRoute: React.FC = () => {
      const [open, setOpen] = React.useState(true);
      return (
        <div>
          <span>History View</span>
          <Dialog isOpen={open} onClose={() => setOpen(false)} title="Quick Modal">
            <button type="button">Inner Action</button>
          </Dialog>
        </div>
      );
    };

    render(
      <MemoryRouter initialEntries={['/dashboard', '/history']} initialIndex={1}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route path="dashboard" element={<div>Dashboard View</div>} />
            <Route path="history" element={<OverlayRoute />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(CapacitorApp.addListener).toHaveBeenCalledWith(
        'backButton',
        expect.any(Function)
      );
      expect(capturedBackHandler).toBeDefined();
    });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('data-state', 'open');

    // First back press: closes the dialog (now data-state="closed", still in 150ms exit delay)
    capturedBackHandler!({ canGoBack: true });
    await waitFor(() => {
      expect(dialog).toHaveAttribute('data-state', 'closed');
    });
    expect(dialog.parentElement).toHaveClass('pointer-events-none');
    expect(dialog.parentElement).toHaveAttribute('aria-hidden', 'true');

    // Second back press immediately during exit delay: ignores closing overlay and navigates back
    capturedBackHandler!({ canGoBack: true });
    await waitFor(() => {
      expect(screen.getByText('Dashboard View')).toBeInTheDocument();
    });
  });
});
