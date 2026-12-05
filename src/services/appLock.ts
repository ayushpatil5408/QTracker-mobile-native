import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';

const PIN_KEY = 'qtracker_app_lock_pin_hash';
const LOCK_ENABLED_KEY = 'qtracker_app_lock_enabled';
const BIOMETRIC_ENABLED_KEY = 'qtracker_app_lock_biometric';
const LOCK_TIMEOUT_KEY = 'qtracker_app_lock_timeout_sec';

async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`qtracker-local-pin:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure contexts
  let hash = 2166136261;
  for (let i = 0; i < data.length; i += 1) {
    hash ^= data[i] ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await SecureStorage.set(key, value);
    return;
  }
  await Preferences.set({ key, value });
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const value = await SecureStorage.get(key);
      return typeof value === 'string' ? value : null;
    } catch {
      return null;
    }
  }
  const { value } = await Preferences.get({ key });
  return value ?? null;
}

async function removeSecureItem(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await SecureStorage.remove(key);
    } catch {
      // Ignore missing key
    }
    return;
  }
  await Preferences.remove({ key });
}

export async function isAppLockEnabled(): Promise<boolean> {
  const { value } = await Preferences.get({ key: LOCK_ENABLED_KEY });
  return value === 'true';
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  await Preferences.set({
    key: LOCK_ENABLED_KEY,
    value: enabled ? 'true' : 'false',
  });
}

export async function hasPin(): Promise<boolean> {
  const stored = await getSecureItem(PIN_KEY);
  return Boolean(stored);
}

export async function setPin(pin: string): Promise<void> {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN must be 4 to 6 digits.');
  }
  const hashed = await hashPin(pin);
  await setSecureItem(PIN_KEY, hashed);
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await getSecureItem(PIN_KEY);
  if (!stored) return false;
  const hashed = await hashPin(pin);
  return stored === hashed;
}

export async function clearPin(): Promise<void> {
  await removeSecureItem(PIN_KEY);
  await setAppLockEnabled(false);
  await setBiometricEnabled(false);
}

export async function isBiometricEnabled(): Promise<boolean> {
  const { value } = await Preferences.get({ key: BIOMETRIC_ENABLED_KEY });
  return value === 'true';
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  await Preferences.set({
    key: BIOMETRIC_ENABLED_KEY,
    value: enabled ? 'true' : 'false',
  });
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    const info = await BiometricAuth.checkBiometry();
    return Boolean(info.isAvailable);
  } catch {
    return false;
  }
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    await BiometricAuth.authenticate({
      reason: 'Unlock QTracker',
      cancelTitle: 'Use PIN',
      allowDeviceCredential: true,
      iosFallbackTitle: 'Use PIN',
      androidTitle: 'Unlock QTracker',
      androidSubtitle: 'Verify your identity to continue',
    });
    return true;
  } catch {
    return false;
  }
}

export async function getLockTimeoutSeconds(): Promise<number> {
  const { value } = await Preferences.get({ key: LOCK_TIMEOUT_KEY });
  const parsed = value ? Number.parseInt(value, 10) : 0;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export async function setLockTimeoutSeconds(seconds: number): Promise<void> {
  await Preferences.set({
    key: LOCK_TIMEOUT_KEY,
    value: String(Math.max(0, Math.round(seconds))),
  });
}
