import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Keyboard } from '@capacitor/keyboard';

let initialized = false;

/**
 * Configures native StatusBar, hides SplashScreen after mount,
 * and ensures focused form inputs scroll into view when the soft keyboard opens.
 */
export async function initNativeShell(): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('focusin', (event) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 180);
      }
    });
  }

  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#011425' });
    }
  } catch {
    // Ignore if unavailable
  }

  try {
    await Keyboard.setScroll({ isDisabled: false });
  } catch {
    // Ignore if unavailable
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch {
    // Ignore if unavailable
  }
}
