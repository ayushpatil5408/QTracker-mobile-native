import { useState, useEffect, useCallback } from 'react';
import { isStandaloneMode } from '@/lib/pwa';

export const PWA_DISMISSED_STORAGE_KEY = 'qtracker_pwa_install_dismissed';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export interface PWAInstallState {
  isInstallable: boolean;
  isInstalled: boolean;
  isDismissed: boolean;
  promptInstall: () => Promise<boolean>;
  dismissInstall: () => void;
  resetDismissal: () => void;
}

export function checkIsInstalled(): boolean {
  return isStandaloneMode();
}

export function usePWAInstall(): PWAInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => checkIsInstalled());
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(PWA_DISMISSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Listen for changes in standalone display mode if supported
    let mediaQuery: MediaQueryList | null = null;
    let handleDisplayModeChange: ((e: MediaQueryListEvent) => void) | null = null;

    if (typeof window.matchMedia === 'function') {
      try {
        mediaQuery = window.matchMedia('(display-mode: standalone)');
        handleDisplayModeChange = (e: MediaQueryListEvent) => {
          if (e.matches) {
            setIsInstalled(true);
            setDeferredPrompt(null);
          }
        };

        if (mediaQuery.addEventListener) {
          mediaQuery.addEventListener('change', handleDisplayModeChange);
        } else if (mediaQuery.addListener) {
          mediaQuery.addListener(handleDisplayModeChange);
        }
      } catch {
        // Safe fallback for environments where matchMedia behaves non-standardly
      }
    }

    // Listen for browser install prompt trigger
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    // Listen for successful installation event
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      if (mediaQuery && handleDisplayModeChange) {
        if (mediaQuery.removeEventListener) {
          mediaQuery.removeEventListener('change', handleDisplayModeChange);
        } else if (mediaQuery.removeListener) {
          mediaQuery.removeListener(handleDisplayModeChange);
        }
      }
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) {
      return false;
    }

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        return true;
      }
      return false;
    } catch (err) {
      console.error('[QTracker PWA] Failed to prompt installation:', err);
      return false;
    }
  }, [deferredPrompt]);

  const dismissInstall = useCallback(() => {
    setIsDismissed(true);
    try {
      localStorage.setItem(PWA_DISMISSED_STORAGE_KEY, 'true');
    } catch {
      // Storage access may be restricted
    }
  }, []);

  const resetDismissal = useCallback(() => {
    setIsDismissed(false);
    try {
      localStorage.removeItem(PWA_DISMISSED_STORAGE_KEY);
    } catch {
      // Storage access may be restricted
    }
  }, []);

  return {
    isInstallable: !!deferredPrompt && !isInstalled,
    isInstalled,
    isDismissed,
    promptInstall,
    dismissInstall,
    resetDismissal,
  };
}
