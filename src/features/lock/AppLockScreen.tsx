import React, { useEffect, useState } from 'react';
import { Lock, Fingerprint, Delete } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isBiometricAvailable, isBiometricEnabled } from '@/services/appLock';
import { Button } from '@/components/ui/Button';
import { triggerErrorHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export const AppLockScreen: React.FC = () => {
  const { profile, unlockWithPin, unlockWithBiometrics } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [bioReady, setBioReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [avail, enabled] = await Promise.all([
        isBiometricAvailable(),
        isBiometricEnabled(),
      ]);
      if (!active) return;
      if (avail && enabled) {
        setBioReady(true);
        await unlockWithBiometrics();
      }
    })();
    return () => {
      active = false;
    };
  }, [unlockWithBiometrics]);

  const triggerPinError = (message: string) => {
    setError(message);
    setIsShaking(false);
    void triggerErrorHaptic();
    window.requestAnimationFrame(() => {
      setIsShaking(true);
    });
  };

  const handleDigit = async (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    setIsShaking(false);

    if (next.length >= 4) {
      const ok = await unlockWithPin(next);
      if (ok) {
        setPin('');
        return;
      }
      if (next.length === 6) {
        triggerPinError('Incorrect PIN. Please try again.');
        setPin('');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      triggerPinError('Enter your 4–6 digit PIN.');
      return;
    }
    const ok = await unlockWithPin(pin);
    if (!ok) {
      triggerPinError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen w-full bg-canvas bg-dot-grid text-ink flex items-center justify-center p-5 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-sm surface-panel rounded-panel p-6 text-center page-enter">
        <div className="w-14 h-14 mx-auto mb-4 rounded-control bg-surface-2 border border-line-strong flex items-center justify-center relative">
          <Lock className="w-6 h-6 text-ink" />
          <span className="signal-dot absolute top-2 right-2" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-ink">QTracker Locked</h1>
        <p className="text-xs text-ink-muted-aa mt-1 mb-6">
          {profile ? `Welcome back, ${profile.displayName}` : 'Enter PIN to unlock'}
        </p>

        <form onSubmit={handleSubmit}>
          <div
            onAnimationEnd={() => setIsShaking(false)}
            className={cn(
              'flex justify-center gap-3 mb-4',
              isShaking && 'animate-shake'
            )}
          >
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className={cn(
                  'w-3.5 h-3.5 rounded-full border transition-[transform,background-color,border-color] duration-fast',
                  error
                    ? 'border-signal bg-signal/30'
                    : idx < pin.length
                      ? 'bg-signal border-signal scale-110'
                      : 'bg-transparent border-line-strong'
                )}
              />
            ))}
          </div>

          {error && (
            <p className="text-xs text-signal-text font-medium mb-3" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto mb-4">
            {digits.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => void handleDigit(d)}
                className="h-14 rounded-control bg-surface-2 hover:bg-surface-hover border border-line hover:border-line-strong text-xl font-dot text-ink transition-colors press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => (bioReady ? void unlockWithBiometrics() : undefined)}
              disabled={!bioReady}
              aria-label="Unlock with biometrics"
              className="h-14 rounded-control bg-surface-2 hover:bg-surface-hover border border-line flex items-center justify-center disabled:opacity-30 press transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Fingerprint className="w-6 h-6 text-ink" />
            </button>
            <button
              type="button"
              onClick={() => void handleDigit('0')}
              className="h-14 rounded-control bg-surface-2 hover:bg-surface-hover border border-line hover:border-line-strong text-xl font-dot text-ink transition-colors press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="h-14 rounded-control bg-surface-2 hover:bg-surface-hover border border-line flex items-center justify-center text-ink-secondary hover:text-ink press transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <Button type="submit" className="w-full min-h-[44px]">
            Unlock
          </Button>
        </form>
      </div>
    </div>
  );
};
