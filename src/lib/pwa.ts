/**
 * QTracker PWA Architecture & Security Definitions
 *
 * This module defines the runtime configurations, manifest contracts,
 * and security boundaries for QTracker's Progressive Web App application shell.
 *
 * SECURITY POLICY:
 * The service worker is strictly an APPLICATION-SHELL cache.
 * Private academic performance records, Supabase database responses,
 * authentication tokens, and user profiles must NEVER be cached by the service worker.
 */

export const PWA_CONFIG = {
  name: 'QTracker',
  shortName: 'QTracker',
  description:
    'Academic Performance Intelligence platform for students and entrance-exam aspirants. Track what you actually did and see exactly how you are progressing.',
  startUrl: '/',
  display: 'standalone' as const,
  themeColor: '#0b0f19',
  backgroundColor: '#0b0f19',
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
} as const;

/**
 * Patterns and endpoints strictly excluded from service worker navigation fallbacks and caches.
 */
export const PWA_SECURITY_EXCLUSIONS = [
  '/auth/v1',
  '/rest/v1',
  '/realtime/v1',
  '/storage/v1',
  '/functions/v1',
  'supabase.co',
] as const;

/**
 * Checks if the current window/environment is executing in standalone (installed) PWA mode.
 */
export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;

  const isStandaloneMedia =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;

  const isNavigatorStandalone =
    typeof window.navigator !== 'undefined' &&
    (window.navigator as unknown as { standalone?: boolean })?.standalone === true;

  return isStandaloneMedia || isNavigatorStandalone;
}

/**
 * Safely registers the QTracker service worker.
 * Guaranteed not to throw or interrupt application bootstrap on unsupported browsers or errors.
 */
export async function registerServiceWorker(
  swUrl: string = '/sw.js'
): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register(swUrl, { scope: '/' });
    return registration;
  } catch (error) {
    console.warn('[QTracker PWA] Service worker registration failed non-fatally:', error);
    return null;
  }
}
