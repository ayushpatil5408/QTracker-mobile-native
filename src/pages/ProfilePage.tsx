import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getProfile, updateProfile } from '@/services/profile';
import { ROUTES } from '@/lib/constants';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Select,
  Button,
  Badge,
} from '@/components/ui';
import {
  User as UserIcon,
  Shield,
  Clock,
  Compass,
  Save,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [displayName, setDisplayName] = useState(
    profile?.displayName || (user?.user_metadata?.display_name as string) || 'Aspirant'
  );
  const [timezone, setTimezone] = useState(
    profile?.timezone || (user?.user_metadata?.timezone as string) || 'Asia/Kolkata'
  );
  const [targetStream, setTargetStream] = useState('general');

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      if (user?.id) {
        setIsLoadingProfile(true);
        const res = await getProfile();
        if (isMounted && res.data) {
          setDisplayName(res.data.displayName);
          setTimezone(res.data.timezone);
        }
        if (isMounted) {
          setIsLoadingProfile(false);
        }
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const handleSave = async () => {
    setSaveSuccess(null);
    setSaveError(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setSaveError('Display name cannot be empty.');
      return;
    }

    if (cleanName.length > 50) {
      setSaveError('Display name cannot exceed 50 characters.');
      return;
    }

    setIsSaving(true);
    const res = await updateProfile({
      displayName: cleanName,
      timezone: timezone.trim(),
    });
    setIsSaving(false);

    if (res.error) {
      setSaveError(res.error);
    } else {
      setSaveSuccess('Profile identity and timezone updated successfully.');
      await refreshProfile();
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOut();
    setIsSigningOut(false);
    navigate(ROUTES.DASHBOARD, { replace: true });
  };

  const userEmail = user?.email || profile?.email || 'Local Device Profile';

  return (
    <div className="space-y-6 sm:space-y-8 max-w-3xl mx-auto animate-in fade-in duration-standard">
      {/* Header */}
      <header className="pb-6 border-b border-border/70 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Student Identity
          </span>
          <span className="text-border">/</span>
          <span className="text-xs text-text-muted">Regional Preferences</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
          Academic Profile
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
          Manage your student display identity, primary exam stream focus, and local
          timezone for calendar-day aggregation.
        </p>
      </header>

      {/* Notification Banner */}
      {saveSuccess && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5 animate-in fade-in"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2.5 animate-in fade-in"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* Profile Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-primary font-bold shadow-xs">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <CardTitle>Aspirant Identity</CardTitle>
              <CardDescription>
                Visible within your private performance cockpit
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="primary" size="sm">
              Authenticated Account
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingProfile ? (
            <div className="flex items-center justify-center py-6 text-xs text-text-muted gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Loading student profile...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  id="profile-display-name"
                  label="Display Name"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (saveSuccess) setSaveSuccess(null);
                    if (saveError) setSaveError(null);
                  }}
                  maxLength={50}
                  helperText="Name shown across your cockpit instrument views."
                />
                <Input
                  id="profile-email"
                  label="Email Address"
                  value={userEmail}
                  disabled
                  helperText="Managed by Supabase Auth (read-only identity boundary)."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Select
                    label="Timezone Preference"
                    value={timezone}
                    onChange={(e) => {
                      setTimezone(e.target.value);
                      if (saveSuccess) setSaveSuccess(null);
                      if (saveError) setSaveError(null);
                    }}
                    options={[
                      { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST • UTC+05:30)' },
                      {
                        value: 'America/New_York',
                        label: 'America/New_York (EST • UTC-05:00)',
                      },
                      {
                        value: 'America/Los_Angeles',
                        label: 'America/Los_Angeles (PST • UTC-08:00)',
                      },
                      { value: 'Europe/London', label: 'Europe/London (GMT • UTC+00:00)' },
                      { value: 'Asia/Dubai', label: 'Asia/Dubai (GST • UTC+04:00)' },
                      { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST • UTC+09:00)' },
                      { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST • UTC+10:00)' },
                      { value: 'UTC', label: 'Coordinated Universal Time (UTC)' },
                    ]}
                    helperText="Calendar-day aggregates will calculate based on this timezone."
                  />
                </div>

                <div className="space-y-1">
                  <Select
                    label="Primary Target Stream"
                    value={targetStream}
                    onChange={(e) => setTargetStream(e.target.value)}
                    options={[
                      { value: 'general', label: 'General Academic Work (No Exam)' },
                      { value: 'neet_pg', label: 'NEET PG Entrance' },
                      { value: 'usmle_step1', label: 'USMLE Step 1' },
                      { value: 'inicet', label: 'INI-CET Entrance' },
                      { value: 'jee_advanced', label: 'JEE Advanced' },
                    ]}
                    helperText="Optional academic focus context"
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            isLoading={isSigningOut}
            className="text-xs text-danger hover:text-danger hover:bg-danger/10 w-full sm:w-auto"
            leftIcon={<LogOut className="w-3.5 h-3.5" />}
          >
            Sign Out
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            isLoading={isSaving}
            className="w-full sm:w-auto"
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Save Preferences
          </Button>
        </CardFooter>
      </Card>

      {/* Data Isolation & Security Statement */}
      <Card variant="subtle">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <CardTitle>Data Isolation & Privacy Architecture</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="text-xs text-text-secondary space-y-2.5 leading-relaxed">
          <p>
            QTracker operates under strict per-account data isolation. No public profile,
            teacher surveillance, or parent monitoring portal exists in MVP.
          </p>
          <div className="flex items-center gap-2 text-text-muted text-[11px] pt-1">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span>UTC session synchronization with local timezone projection</span>
          </div>
          <div className="flex items-center gap-2 text-text-muted text-[11px]">
            <Compass className="w-3.5 h-3.5 text-primary" />
            <span>
              Adheres to OWASP session guidelines & PostgreSQL row-level isolation
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
