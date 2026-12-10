import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Clock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding } = useAuth();
  const detectedTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState(detectedTimezone);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const timezoneOptions = COMMON_TIMEZONES.includes(detectedTimezone)
    ? COMMON_TIMEZONES
    : [detectedTimezone, ...COMMON_TIMEZONES];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!displayName.trim()) {
      setError('Please enter your name to personalize your cockpit.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await completeOnboarding(displayName.trim(), timezone);
      if (res.error) {
        setError(res.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-canvas bg-dot-grid text-ink flex items-center justify-center p-5 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
      <div className="w-full max-w-md surface-panel rounded-panel p-6 sm:p-8 page-enter">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-12 h-12 rounded-control bg-surface-2 border border-line-strong flex items-center justify-center relative">
            <Sparkles className="w-5 h-5 text-ink" />
            <span className="signal-dot absolute top-2 right-2" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Welcome to QTracker
            </h1>
            <p className="label-micro text-ink-muted-aa mt-1">
              100% Private · Stored Locally on Device
            </p>
          </div>
        </div>

        <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
          Your academic performance cockpit runs completely offline in on-device
          SQLite. Set up your local profile to get started.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block label-micro text-ink-muted-aa mb-2"
            >
              Your Name
            </label>
            <Input
              id="onboarding-name"
              type="text"
              placeholder="e.g., Ayush"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div>
            <label
              htmlFor="onboarding-timezone"
              className="flex items-center gap-1.5 label-micro text-ink-muted-aa mb-2"
            >
              <Clock className="w-3.5 h-3.5" />
              Timezone
            </label>
            <select
              id="onboarding-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full min-h-[44px] rounded-control bg-surface-2 border border-line hover:border-line-strong px-3.5 py-2.5 text-base sm:text-sm pointer-coarse:text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz} className="bg-surface-2 text-ink">
                  {tz}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-control bg-signal/15 border border-signal/35 px-3.5 py-2.5 text-xs text-signal-text font-medium"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] text-base font-semibold"
          >
            {submitting ? 'Setting up cockpit…' : 'Enter Cockpit'}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-line flex items-center gap-2.5 text-xs text-ink-muted-aa">
          <ShieldCheck className="w-4 h-4 text-data-correct shrink-0" />
          <span>
            No account, no cloud sync, no network required. Export backups anytime
            in Settings.
          </span>
        </div>
      </div>
    </div>
  );
};
