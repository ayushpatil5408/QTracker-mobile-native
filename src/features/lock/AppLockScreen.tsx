import React, { useEffect, useState } from 'react';
import { Lock, Fingerprint, Delete } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isBiometricAvailable, isBiometricEnabled } from '@/services/appLock';
import { Button } from '@/components/ui/Button';

export const AppLockScreen: React.FC = () => {
  const { profile, unlockWithPin, unlockWithBiometrics } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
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

  const handleDigit = async (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError(null);

    if (next.length >= 4) {
      const ok = await unlockWithPin(next);
      if (ok) {
        setPin('');
        return;
      }
      if (next.length === 6) {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      setError('Enter your 4–6 digit PIN.');
      return;
    }
    const ok = await unlockWithPin(pin);
    if (!ok) {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen w-full bg-[#011425] text-white flex items-center justify-center p-5 safe-area-all">
      <div className="w-full max-w-sm rounded-3xl bg-[#1F4959]/45 backdrop-blur-xl border border-white/15 p-6 shadow-2xl text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#5C7C89]/30 border border-white/20 flex items-center justify-center">
          <Lock className="w-7 h-7 text-[#93C5FD]" />
        </div>
        <h1 className="text-xl font-bold font-display">QTracker Locked</h1>
        <p className="text-xs text-[#A5C0CE] mt-1 mb-6">
          {profile ? `Welcome back, ${profile.displayName}` : 'Enter PIN to unlock'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="flex justify-center gap-3 mb-4">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-all ${
                  idx < pin.length
                    ? 'bg-white border-white scale-110'
                    : 'bg-transparent border-white/30'
                }`}
              />
            ))}
          </div>

          {error && (
            <p className="text-xs text-red-300 mb-3" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto mb-4">
            {digits.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => void handleDigit(d)}
                className="h-14 rounded-2xl bg-[#011425]/60 hover:bg-[#5C7C89]/40 active:scale-95 border border-white/10 text-xl font-semibold font-mono transition"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => (bioReady ? void unlockWithBiometrics() : undefined)}
              disabled={!bioReady}
              aria-label="Unlock with biometrics"
              className="h-14 rounded-2xl bg-[#011425]/40 border border-white/10 flex items-center justify-center disabled:opacity-30 active:scale-95 transition"
            >
              <Fingerprint className="w-6 h-6 text-[#93C5FD]" />
            </button>
            <button
              type="button"
              onClick={() => void handleDigit('0')}
              className="h-14 rounded-2xl bg-[#011425]/60 hover:bg-[#5C7C89]/40 active:scale-95 border border-white/10 text-xl font-semibold font-mono transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              aria-label="Backspace"
              className="h-14 rounded-2xl bg-[#011425]/40 hover:bg-white/10 active:scale-95 border border-white/10 flex items-center justify-center transition"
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
