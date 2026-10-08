import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { PWAInstallAction } from '@/components/pwa/PWAInstallAction';
import { PWAStatusCard } from '@/components/pwa/PWAStatusCard';
import { PWA_DISMISSED_STORAGE_KEY } from '@/hooks/usePWAInstall';

describe('PWA Install UX & State Management', () => {
  let originalMatchMedia: typeof window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    originalMatchMedia = window.matchMedia;

    // Default matchMedia: not standalone
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    localStorage.clear();
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  const createMockPromptEvent = () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const userChoicePromise = Promise.resolve({ outcome: 'accepted' as const, platform: 'web' });
    const event = new Event('beforeinstallprompt') as unknown as {
      platforms: string[];
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
      prompt: () => Promise<void>;
      preventDefault: () => void;
    };
    event.preventDefault = vi.fn();
    event.prompt = promptMock;
    event.userChoice = userChoicePromise;
    return { event, promptMock };
  };

  describe('PWAInstallAction Component', () => {
    it('is completely hidden when install is unavailable', () => {
      const { container } = render(<PWAInstallAction />);
      expect(container.firstChild).toBeNull();
    });

    it('renders unobtrusive install action when beforeinstallprompt event is fired', () => {
      render(<PWAInstallAction />);

      const { event } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      expect(screen.getByRole('region', { name: /install application/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /install qtracker as standalone app/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /dismiss install suggestion/i })).toBeInTheDocument();
    });

    it('triggers prompt() when the install button is clicked', async () => {
      render(<PWAInstallAction />);

      const { event, promptMock } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      const installButton = screen.getByRole('button', {
        name: /install qtracker as standalone app/i,
      });

      await act(async () => {
        fireEvent.click(installButton);
      });

      expect(promptMock).toHaveBeenCalledTimes(1);
    });

    it('dismisses the prompt, saves to localStorage, and hides UI when dismissed', () => {
      render(<PWAInstallAction />);

      const { event } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      const dismissButton = screen.getByRole('button', {
        name: /dismiss install suggestion/i,
      });

      act(() => {
        fireEvent.click(dismissButton);
      });

      expect(localStorage.getItem(PWA_DISMISSED_STORAGE_KEY)).toBe('true');
      expect(screen.queryByRole('region', { name: /install application/i })).toBeNull();
    });

    it('does not render if previously dismissed by the user in localStorage', () => {
      localStorage.setItem(PWA_DISMISSED_STORAGE_KEY, 'true');

      const { container } = render(<PWAInstallAction />);

      const { event } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      expect(container.firstChild).toBeNull();
    });

    it('does not render if the application is already running in standalone display mode', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: query === '(display-mode: standalone)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      const { container } = render(<PWAInstallAction />);

      const { event } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      expect(container.firstChild).toBeNull();
    });
  });

  describe('PWAStatusCard Component', () => {
    it('renders browser mode status and security boundary notice by default', () => {
      render(<PWAStatusCard />);

      expect(screen.getByText('Application Shell & Standalone Experience')).toBeInTheDocument();
      expect(screen.getByText('Browser Mode')).toBeInTheDocument();
      expect(
        screen.getByText(/Supabase endpoints and private academic data are strictly excluded/i)
      ).toBeInTheDocument();
    });

    it('renders standalone cockpit badge when installed', () => {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: query === '(display-mode: standalone)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      render(<PWAStatusCard />);

      expect(screen.getByText('Standalone Cockpit')).toBeInTheDocument();
      expect(screen.getByText('Installed as Standalone App')).toBeInTheDocument();
    });

    it('shows install button when install is available', () => {
      render(<PWAStatusCard />);

      const { event } = createMockPromptEvent();
      act(() => {
        window.dispatchEvent(event as unknown as Event);
      });

      expect(screen.getByRole('button', { name: /install qtracker/i })).toBeInTheDocument();
    });

    it('allows resetting dismissal when previously dismissed', () => {
      localStorage.setItem(PWA_DISMISSED_STORAGE_KEY, 'true');

      render(<PWAStatusCard />);

      const resetButton = screen.getByRole('button', { name: /reset install prompt/i });
      expect(resetButton).toBeInTheDocument();

      act(() => {
        fireEvent.click(resetButton);
      });

      expect(localStorage.getItem(PWA_DISMISSED_STORAGE_KEY)).toBeNull();
    });
  });
});
