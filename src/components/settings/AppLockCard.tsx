import React, { useEffect, useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Switch,
  Input,
  Button,
} from '@/components/ui';
import { Lock, Fingerprint, CheckCircle2 } from 'lucide-react';
import {
  isAppLockEnabled,
  setAppLockEnabled,
  hasPin,
  setPin,
  clearPin,
  isBiometricAvailable,
  isBiometricEnabled,
  setBiometricEnabled,
  getLockTimeoutSeconds,
  setLockTimeoutSeconds,
} from '@/services/appLock';

export const AppLockCard: React.FC = () => {
  const [lockEnabled, setLockEnabledState] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioEnabled, setBioEnabledState] = useState(false);
  const [timeoutSec, setTimeoutSec] = useState(0);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [enabled, pinExists, bioAvail, bioOn, timeout] = await Promise.all([
        isAppLockEnabled(),
        hasPin(),
        isBiometricAvailable(),
        isBiometricEnabled(),
        getLockTimeoutSeconds(),
      ]);
      if (!active) return;
      setLockEnabledState(enabled);
      setPinConfigured(pinExists);
      setBioAvailable(bioAvail);
      setBioEnabledState(bioOn);
      setTimeoutSec(timeout);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!/^\d{4,6}$/.test(newPin)) {
      setError('PIN must be 4 to 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }

    await setPin(newPin);
    await setAppLockEnabled(true);
    setPinConfigured(true);
    setLockEnabledState(true);
    setNewPin('');
    setConfirmPin('');
    setMessage('App Lock PIN saved and enabled.');
  };

  const handleToggleLock = async (enabled: boolean) => {
    setMessage(null);
    setError(null);
    if (enabled && !pinConfigured) {
      setError('Set a 4–6 digit PIN below to enable App Lock.');
      return;
    }
    await setAppLockEnabled(enabled);
    setLockEnabledState(enabled);
  };

  const handleRemovePin = async () => {
    await clearPin();
    setPinConfigured(false);
    setLockEnabledState(false);
    setBioEnabledState(false);
    setMessage('App Lock PIN removed.');
  };

  const handleToggleBio = async (enabled: boolean) => {
    await setBiometricEnabled(enabled);
    setBioEnabledState(enabled);
  };

  const handleTimeoutChange = async (seconds: number) => {
    setTimeoutSec(seconds);
    await setLockTimeoutSeconds(seconds);
  };

  return (
    <Card variant="glass">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <CardTitle>App Lock &amp; Privacy</CardTitle>
            <CardDescription>
              Protect your local study cockpit with a PIN and optional Face ID /
              Fingerprint unlock.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {message && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs">
            {error}
          </div>
        )}

        <Switch
          checked={lockEnabled}
          onChange={(val) => void handleToggleLock(val)}
          label="Enable App Lock"
          description={
            pinConfigured
              ? 'Require PIN or biometrics when returning to QTracker.'
              : 'Set a 4–6 digit PIN below to enable App Lock.'
          }
        />

        {bioAvailable && lockEnabled && (
          <div className="pt-2 border-t border-white/[0.06]">
            <Switch
              checked={bioEnabled}
              onChange={(val) => void handleToggleBio(val)}
              label="Biometric Unlock (Face ID / Fingerprint)"
              description="Prompt for biometrics automatically on the lock screen."
            />
          </div>
        )}

        {lockEnabled && (
          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-4">
            <span className="text-xs text-text-secondary flex items-center gap-1.5">
              <Fingerprint className="w-3.5 h-3.5 text-primary" />
              Lock after backgrounding
            </span>
            <select
              value={timeoutSec}
              onChange={(e) => void handleTimeoutChange(Number(e.target.value))}
              className="min-h-[40px] rounded-xl bg-[#011425]/70 border border-white/15 px-3 py-1.5 text-xs text-white"
            >
              <option value={0}>Immediately</option>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={300}>5 minutes</option>
            </select>
          </div>
        )}

        <form
          onSubmit={(e) => void handleSavePin(e)}
          className="pt-3 border-t border-white/[0.08] space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              label={pinConfigured ? 'New PIN (4–6 digits)' : 'Set PIN (4–6 digits)'}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              label="Confirm PIN"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" variant="primary" className="min-h-[44px]">
              {pinConfigured ? 'Update PIN' : 'Save PIN'}
            </Button>
            {pinConfigured && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void handleRemovePin()}
                className="min-h-[44px]"
              >
                Remove PIN
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
};
