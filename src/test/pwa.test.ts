import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  PWA_CONFIG,
  PWA_SECURITY_EXCLUSIONS,
  registerServiceWorker,
  isStandaloneMode,
} from '@/lib/pwa';

describe('PWA Foundation & Configuration', () => {
  describe('Manifest Contract', () => {
    it('defines the canonical application name as QTracker', () => {
      expect(PWA_CONFIG.name).toBe('QTracker');
      expect(PWA_CONFIG.shortName).toBe('QTracker');
    });

    it('configures start URL to root /', () => {
      expect(PWA_CONFIG.startUrl).toBe('/');
    });

    it('configures display mode to standalone for academic cockpit experience', () => {
      expect(PWA_CONFIG.display).toBe('standalone');
    });

    it('configures theme and background colors matching QTracker visual tokens', () => {
      expect(PWA_CONFIG.themeColor).toBe('#0b0f19');
      expect(PWA_CONFIG.backgroundColor).toBe('#0b0f19');
    });

    it('specifies the required 192x192, 512x512, and maskable icons', () => {
      const icon192 = PWA_CONFIG.icons.find((i) => i.sizes === '192x192');
      const icon512 = PWA_CONFIG.icons.find(
        (i) => i.sizes === '512x512' && (!('purpose' in i) || i.purpose !== 'maskable')
      );
      const iconMaskable = PWA_CONFIG.icons.find(
        (i) => 'purpose' in i && i.purpose === 'maskable'
      );

      expect(icon192).toBeDefined();
      expect(icon192?.src).toBe('/pwa-192x192.png');
      expect(icon192?.type).toBe('image/png');

      expect(icon512).toBeDefined();
      expect(icon512?.src).toBe('/pwa-512x512.png');
      expect(icon512?.type).toBe('image/png');

      expect(iconMaskable).toBeDefined();
      expect(iconMaskable?.src).toBe('/pwa-maskable-512x512.png');
      expect(iconMaskable?.sizes).toBe('512x512');
    });

    it('verifies icon assets physically exist in the public directory', () => {
      const publicDir = path.resolve(__dirname, '../../public');
      expect(fs.existsSync(path.join(publicDir, 'pwa-192x192.png'))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, 'pwa-512x512.png'))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, 'pwa-maskable-512x512.png'))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, 'apple-touch-icon.png'))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, 'favicon.svg'))).toBe(true);

      // Verify files have content
      const stat192 = fs.statSync(path.join(publicDir, 'pwa-192x192.png'));
      const stat512 = fs.statSync(path.join(publicDir, 'pwa-512x512.png'));
      expect(stat192.size).toBeGreaterThan(100);
      expect(stat512.size).toBeGreaterThan(100);
    });
  });

  describe('Service Worker Security Boundary', () => {
    it('strictly excludes Supabase auth and API endpoints from service worker caching', () => {
      // Must contain all core Supabase REST, auth, realtime, storage, and functions paths
      expect(PWA_SECURITY_EXCLUSIONS).toContain('/auth/v1');
      expect(PWA_SECURITY_EXCLUSIONS).toContain('/rest/v1');
      expect(PWA_SECURITY_EXCLUSIONS).toContain('/realtime/v1');
      expect(PWA_SECURITY_EXCLUSIONS).toContain('/storage/v1');
      expect(PWA_SECURITY_EXCLUSIONS).toContain('/functions/v1');
      expect(PWA_SECURITY_EXCLUSIONS).toContain('supabase.co');
    });

    it('ensures vite.config.ts configures navigateFallbackDenylist against Supabase endpoints', () => {
      const viteConfigContent = fs.readFileSync(
        path.resolve(__dirname, '../../vite.config.ts'),
        'utf-8'
      );

      // Verify VitePWA plugin is configured
      expect(viteConfigContent).toContain('VitePWA(');
      // Verify navigateFallback is index.html
      expect(viteConfigContent).toContain("navigateFallback: '/index.html'");
      // Verify denylist contains Supabase endpoints
      expect(viteConfigContent).toContain('/^\\/auth\\/v1/');
      expect(viteConfigContent).toContain('/^\\/rest\\/v1/');
      expect(viteConfigContent).toContain('/^\\/realtime\\/v1/');
      expect(viteConfigContent).toContain('/^\\/storage\\/v1/');
      expect(viteConfigContent).toContain('/^\\/functions\\/v1/');
      expect(viteConfigContent).toContain('/\\.supabase\\.co/');
    });

    it('ensures runtimeCaching is limited to external fonts and NEVER academic data', () => {
      const viteConfigContent = fs.readFileSync(
        path.resolve(__dirname, '../../vite.config.ts'),
        'utf-8'
      );

      // Verify that the only runtime caching rules are for fonts
      expect(viteConfigContent).toContain('fonts\\.googleapis\\.com');
      expect(viteConfigContent).toContain('fonts\\.gstatic\\.com');

      // Verify no api or data caching rules exist
      expect(viteConfigContent).not.toContain('/rest/v1/study_sessions');
      expect(viteConfigContent).not.toContain('/rest/v1/notifications');
      expect(viteConfigContent).not.toContain('cacheName: "supabase-data"');
    });
  });

  describe('Service Worker Registration Resilience', () => {
    const originalNavigator = global.navigator;

    beforeEach(() => {
      vi.restoreAllMocks();
    });

    afterEach(() => {
      Object.defineProperty(global, 'navigator', {
        value: originalNavigator,
        writable: true,
      });
    });

    it('gracefully returns null if serviceWorker is unsupported in the browser', async () => {
      Object.defineProperty(global, 'navigator', {
        value: {},
        writable: true,
      });

      const result = await registerServiceWorker();
      expect(result).toBeNull();
    });

    it('safely handles registration rejection without throwing an unhandled exception', async () => {
      const registerMock = vi.fn().mockRejectedValue(new Error('Security error'));
      Object.defineProperty(global, 'navigator', {
        value: {
          serviceWorker: {
            register: registerMock,
          },
        },
        writable: true,
      });

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const result = await registerServiceWorker('/sw.js');
      expect(result).toBeNull();
      expect(warnSpy).toHaveBeenCalled();
      expect(registerMock).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    });

    it('resolves registration successfully when serviceWorker.register succeeds', async () => {
      const fakeRegistration = { scope: '/', active: {} } as unknown as ServiceWorkerRegistration;
      const registerMock = vi.fn().mockResolvedValue(fakeRegistration);
      Object.defineProperty(global, 'navigator', {
        value: {
          serviceWorker: {
            register: registerMock,
          },
        },
        writable: true,
      });

      const result = await registerServiceWorker('/sw.js');
      expect(result).toBe(fakeRegistration);
      expect(registerMock).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    });
  });

  describe('Display Mode Detection', () => {
    it('detects standalone mode when matchMedia matches', () => {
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

      expect(isStandaloneMode()).toBe(true);
    });

    it('returns false when in standard browser tab mode', () => {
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

      expect(isStandaloneMode()).toBe(false);
    });
  });
});
