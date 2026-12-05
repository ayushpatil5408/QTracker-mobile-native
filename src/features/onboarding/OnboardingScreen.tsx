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
    <div className="min-h-screen w-full bg-[#011425] text-white flex items-center justify-center p-5 safe-area-all">
      <div className="w-full max-w-md rounded-3xl bg-[#1F4959]/45 backdrop-blur-xl border border-white/15 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#5C7C89]/30 border border-white/20 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-[#93C5FD]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight font-display">
              Welcome to QTracker
            </h1>
            <p className="text-xs text-[#A5C0CE]">
              100% Private · Stored Locally on Device
            </p>
          </div>
        </div>

        <p className="text-sm text-[#D1E3EC] mb-6 leading-relaxed">
          Your academic performance cockpit runs completely offline in on-device
          SQLite. Set up your local profile to get started.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block text-xs font-semibold uppercase tracking-wider text-[#A5C0CE] mb-2"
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
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A5C0CE] mb-2"
            >
              <Clock className="w-3.5 h-3.5" />
              Timezone
            </label>
            <select
              id="onboarding-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#011425]/70 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5C7C89]"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz} className="bg-[#011425] text-white">
                  {tz}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/30 px-3.5 py-2.5 text-xs text-red-200">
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

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-[#A5C0CE]">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            No account, no cloud sync, no network required. Export backups anytime
            in Settings.
          </span>
        </div>
      </div>
    </div>
  );
};
