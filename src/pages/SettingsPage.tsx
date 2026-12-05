import React, { useState, useEffect } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Switch,
  Input,
  Button,
  Badge,
} from '@/components/ui';
import {
  Bell,
  Sliders,
  Archive,
  Save,
  ShieldCheck,
  Target,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { PWAStatusCard } from '@/components/pwa/PWAStatusCard';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/services/notifications';
import { scheduleDailyReminder } from '@/services/localNotifications';
import { DataSafetyCard } from '@/components/settings/DataSafetyCard';
import { AppLockCard } from '@/components/settings/AppLockCard';

export const SettingsPage: React.FC = () => {
  // Alert Preferences State
  const [accuracyAlerts, setAccuracyAlerts] = useState(true);
  const [timeAlerts, setTimeAlerts] = useState(true);
  const [volumeAlerts, setVolumeAlerts] = useState(false);
  const [consistencyAlerts, setConsistencyAlerts] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(false);
  const [dailyReminderTime, setDailyReminderTime] = useState('20:00');
  const [weeklyBackupReminderEnabled, setWeeklyBackupReminderEnabled] = useState(false);

  // Targets State
  const [targetQuestions, setTargetQuestions] = useState('');
  const [targetDuration, setTargetDuration] = useState('');

  // Status & Feedback
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadPreferences() {
      setIsLoading(true);
      const res = await getNotificationPreferences();
      if (isMounted && res.data) {
        setAccuracyAlerts(res.data.accuracyAlerts);
        setTimeAlerts(res.data.timeAlerts);
        setVolumeAlerts(res.data.volumeAlerts);
        setConsistencyAlerts(res.data.consistencyAlerts);
        setPushEnabled(res.data.notificationsEnabled);
        setDailyReminderEnabled(res.data.dailyReminderEnabled);
        setDailyReminderTime(res.data.dailyReminderTime);
        setWeeklyBackupReminderEnabled(res.data.weeklyBackupReminderEnabled);
        setTargetQuestions(
          res.data.dailyTargetQuestions != null
            ? String(res.data.dailyTargetQuestions)
            : ''
        );
        setTargetDuration(
          res.data.dailyTargetMinutes != null
            ? String(res.data.dailyTargetMinutes)
            : ''
        );
      }
      if (isMounted) {
        setIsLoading(false);
      }
    }
    loadPreferences();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSaveAlertPreferences = async () => {
    setSaveSuccess(null);
    setSaveError(null);
    setIsSaving(true);

    const res = await updateNotificationPreferences({
      accuracyAlerts,
      timeAlerts,
      volumeAlerts,
      consistencyAlerts,
      notificationsEnabled: pushEnabled,
      dailyReminderEnabled,
      dailyReminderTime,
    });

    if (!res.error) {
      await scheduleDailyReminder(dailyReminderEnabled, dailyReminderTime);
    }

    setIsSaving(false);

    if (res.error) {
      setSaveError(res.error);
    } else {
      setSaveSuccess('Alert preferences successfully saved to your device.');
    }
  };

  const handleSaveTargets = async () => {
    setSaveSuccess(null);
    setSaveError(null);
    setIsSaving(true);

    const parsedQuestions = targetQuestions.trim()
      ? Number.parseInt(targetQuestions, 10)
      : null;
    const parsedMinutes = targetDuration.trim()
      ? Number.parseInt(targetDuration, 10)
      : null;

    const res = await updateNotificationPreferences({
      dailyTargetQuestions:
        parsedQuestions !== null && Number.isFinite(parsedQuestions)
          ? Math.max(0, parsedQuestions)
          : null,
      dailyTargetMinutes:
        parsedMinutes !== null && Number.isFinite(parsedMinutes)
          ? Math.max(0, parsedMinutes)
          : null,
    });

    setIsSaving(false);
    if (res.error) {
      setSaveError(res.error);
    } else {
      setSaveSuccess('Daily target settings saved.');
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-3xl mx-auto animate-in fade-in duration-standard">
      {/* Header */}
      <header className="pb-6 border-b border-border/70 space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            System Configuration
          </span>
          <span className="text-border">/</span>
          <span className="text-xs text-text-muted">Thresholds & Defaults</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
          Alert Settings & Preferences
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
          Configure baseline deviation thresholds, notification channel permissions, and
          archive status for subjects and exams.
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

      {/* Observational Alert Preferences */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-2xs">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Autonomous Alert Triggers</CardTitle>
              <CardDescription>
                Define which statistical deviations generate in-app alerts
              </CardDescription>
            </div>
          </div>
          <Badge variant="primary" size="sm">
            Rules Engine
          </Badge>
        </CardHeader>
        <CardContent className="space-y-5">
          {isLoading ? (
            <div className="flex items-center justify-center py-6 text-xs text-text-muted gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Loading alert preferences...</span>
            </div>
          ) : (
            <>
              <Switch
                checked={accuracyAlerts}
                onChange={(val) => {
                  setAccuracyAlerts(val);
                  if (saveSuccess) setSaveSuccess(null);
                }}
                label="Accuracy Decline Trigger"
                description="Alert when rolling 3-session weighted accuracy drops ≥8 percentage points below baseline (requires ≥30 attempts)."
              />
              <Switch
                checked={timeAlerts}
                onChange={(val) => {
                  setTimeAlerts(val);
                  if (saveSuccess) setSaveSuccess(null);
                }}
                label="Study-Time Drop Trigger"
                description="Alert when 7-day study duration falls ≥25% below prior 7-day baseline."
              />
              <Switch
                checked={volumeAlerts}
                onChange={(val) => {
                  setVolumeAlerts(val);
                  if (saveSuccess) setSaveSuccess(null);
                }}
                label="Question-Volume Drop Trigger"
                description="Alert when 7-day total attempted questions drop ≥25% below prior 7-day volume."
              />
              <Switch
                checked={consistencyAlerts}
                onChange={(val) => {
                  setConsistencyAlerts(val);
                  if (saveSuccess) setSaveSuccess(null);
                }}
                label="Study Consistency Drop Trigger"
                description="Alert when active study days decrease by ≥2 days compared to previous equivalent period."
              />
            </>
          )}
        </CardContent>
        <CardFooter className="flex justify-between items-center border-t border-white/[0.06]">
          <span className="text-xs text-text-muted">
            Preferences are isolated to your student account
          </span>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSaveAlertPreferences}
            isLoading={isSaving}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Save Preferences
          </Button>
        </CardFooter>
      </Card>

      {/* Notification Delivery Channels */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-accent/10 border border-accent/20 text-accent shadow-2xs">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Delivery Channels</CardTitle>
              <CardDescription>
                Authoritative alerts always live in the in-app Inbox
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" size="sm">
            Local Device
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <Switch
            checked={pushEnabled}
            onChange={(val) => {
              setPushEnabled(val);
              if (saveSuccess) setSaveSuccess(null);
            }}
            label="Local OS Notifications"
            description="Show on-device notifications when baseline performance alerts are detected."
          />
          <Switch
            checked={dailyReminderEnabled}
            onChange={(val) => {
              setDailyReminderEnabled(val);
              if (saveSuccess) setSaveSuccess(null);
            }}
            label="Daily Study Reminder"
            description="Schedule a daily local reminder to log your study session."
          />
          {dailyReminderEnabled && (
            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-xs text-text-secondary">Reminder Time</span>
              <input
                type="time"
                value={dailyReminderTime}
                onChange={(e) => setDailyReminderTime(e.target.value)}
                className="min-h-[40px] rounded-xl bg-[#011425]/70 border border-white/15 px-3 py-1.5 text-xs text-white font-mono"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Default Targets (Explicitly Optional) */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Default Daily Targets (Optional)</CardTitle>
              <CardDescription>
                PRD Rule: Targets are never mandatory. Leave blank if you prefer tracking
                without quotas.
              </CardDescription>
            </div>
          </div>
          <Badge variant="default" size="sm">
            Optional
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="number"
              min="0"
              label="Default Daily Question Target"
              value={targetQuestions}
              onChange={(e) => setTargetQuestions(e.target.value)}
              placeholder="e.g. 100"
              helperText="Optional reference quota"
              className="font-numeric"
            />
            <Input
              type="number"
              min="0"
              label="Default Daily Study Time (Minutes)"
              value={targetDuration}
              onChange={(e) => setTargetDuration(e.target.value)}
              placeholder="e.g. 180"
              helperText="e.g. 180 = 3 hours"
              className="font-numeric"
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-between items-center border-t border-white/[0.06]">
          <span className="text-xs text-text-muted">Targets can be adjusted anytime</span>
          <Button
            variant="primary"
            size="sm"
            disabled={isSaving}
            onClick={() => void handleSaveTargets()}
            leftIcon={<Save className="w-3.5 h-3.5" />}
          >
            Save Target Settings
          </Button>
        </CardFooter>
      </Card>

      {/* App Lock & Biometrics */}
      <AppLockCard />

      {/* Data Safety, Backups & Export */}
      <DataSafetyCard
        weeklyBackupReminderEnabled={weeklyBackupReminderEnabled}
        onWeeklyBackupReminderChange={setWeeklyBackupReminderEnabled}
      />

      {/* PWA Standalone Experience & App Shell Status */}
      <PWAStatusCard />

      {/* Entity Archives & Soft-Delete Preservation */}
      <Card variant="glass">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-surface-muted/80 border border-white/[0.06] text-text-muted shadow-2xs">
              <Archive className="w-4 h-4" />
            </div>
            <div>
              <CardTitle>Archived Subjects & Exams</CardTitle>
              <CardDescription>
                PRD Rule: Soft-delete/archive preserves historical session analytics
              </CardDescription>
            </div>
          </div>
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
        </CardHeader>
        <CardContent className="text-xs text-text-muted space-y-2">
          <p>
            No subjects or exams are currently archived. When you archive an entity,
            historical sessions retain the historical reference so longitudinal charts
            remain 100% accurate.
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-text-secondary pt-1">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>
              Archive semantics are preferred over hard deletion to prevent data loss.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
