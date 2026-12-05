import React, { useRef, useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Switch,
} from '@/components/ui';
import {
  Database,
  Download,
  FileSpreadsheet,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  exportBackupJson,
  exportStudySessionsCsv,
  shareOrDownloadFile,
  parseAndValidateBackup,
  restoreBackup,
  deleteAllData,
  type QTrackerBackup,
  type BackupPreview,
} from '@/services/dataBackup';
import { updateNotificationPreferences } from '@/services/notifications';
import { scheduleWeeklyBackupReminder } from '@/services/localNotifications';
import { useAuth } from '@/context/AuthContext';
import { triggerSuccessHaptic, triggerWarningHaptic } from '@/lib/haptics';
import { seedRealisticSessions } from '@/db/seedPerformance';

interface DataSafetyCardProps {
  weeklyBackupReminderEnabled: boolean;
  onWeeklyBackupReminderChange: (enabled: boolean) => void;
}

export const DataSafetyCard: React.FC<DataSafetyCardProps> = ({
  weeklyBackupReminderEnabled,
  onWeeklyBackupReminderChange,
}) => {
  const { refreshProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Restore preview state
  const [pendingBackup, setPendingBackup] = useState<QTrackerBackup | null>(null);
  const [pendingPreview, setPendingPreview] = useState<BackupPreview | null>(null);

  // Double confirmation for Delete All
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);

  const handleExportJson = async () => {
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const json = await exportBackupJson();
      const dateStr = new Date().toISOString().slice(0, 10);
      await shareOrDownloadFile(
        `qtracker-backup-${dateStr}.json`,
        json,
        'application/json'
      );
      setStatusMessage('Full JSON backup exported successfully.');
      void triggerSuccessHaptic();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to export JSON backup.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const csv = await exportStudySessionsCsv();
      const dateStr = new Date().toISOString().slice(0, 10);
      await shareOrDownloadFile(
        `qtracker-sessions-${dateStr}.csv`,
        csv,
        'text/csv'
      );
      setStatusMessage('Study sessions CSV exported successfully.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to export CSV.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (parsed.error || !parsed.backup || !parsed.preview) {
        setErrorMessage(parsed.error ?? 'Invalid backup file.');
        setPendingBackup(null);
        setPendingPreview(null);
        return;
      }
      setPendingBackup(parsed.backup);
      setPendingPreview(parsed.preview);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to read selected file.'
      );
    }
  };

  const handleConfirmRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    setBusy(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await restoreBackup(pendingBackup, mode);
      await refreshProfile();
      setPendingBackup(null);
      setPendingPreview(null);
      setStatusMessage(
        `Backup restored (${mode === 'replace' ? 'Replaced all data' : 'Merged with existing data'}).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Restore failed (rolled back): ${err.message}`
          : 'Restore failed and was rolled back.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleWeeklyReminder = async (enabled: boolean) => {
    onWeeklyBackupReminderChange(enabled);
    await updateNotificationPreferences({ weeklyBackupReminderEnabled: enabled });
    await scheduleWeeklyBackupReminder(enabled);
  };

  const handleDeleteAll = async () => {
    if (deleteStep < 2) {
      setDeleteStep((s) => (s + 1) as 0 | 1 | 2);
      return;
    }

    setBusy(true);
    setErrorMessage(null);
    try {
      await deleteAllData();
      void triggerWarningHaptic();
      setDeleteStep(0);
      await refreshProfile();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete local data.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card variant="glass">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <CardTitle>Data Safety &amp; Backups</CardTitle>
            <CardDescription>
              All data lives locally in SQLite on this device. Export regular backups so
              you never lose your study history.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {statusMessage && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Export Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            type="button"
            variant="primary"
            disabled={busy}
            onClick={() => void handleExportJson()}
            leftIcon={<Download className="w-4 h-4" />}
            className="min-h-[44px]"
          >
            Export Full Backup (JSON)
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void handleExportCsv()}
            leftIcon={<FileSpreadsheet className="w-4 h-4" />}
            className="min-h-[44px]"
          >
            Export Sessions (CSV)
          </Button>
        </div>

        {/* Import / Restore */}
        <div className="pt-2 border-t border-white/[0.08] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-text-primary">
                Restore from Backup JSON
              </p>
              <p className="text-xs text-text-muted">
                Preview counts and choose Merge or Replace before applying.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              Choose Backup File
            </Button>
          </div>

          {pendingPreview && (
            <div className="p-4 rounded-2xl bg-[#011425]/70 border border-white/15 space-y-3">
              <div className="text-xs text-[#A5C0CE]">
                <span className="font-semibold text-white">Backup Preview</span> · Exported{' '}
                {new Date(pendingPreview.exportedAt).toLocaleString()} (Schema v
                {pendingPreview.schemaVersion})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-text-muted">Subjects</div>
                  <div className="font-mono font-semibold text-white">
                    {pendingPreview.counts.subjects}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-text-muted">Exams</div>
                  <div className="font-mono font-semibold text-white">
                    {pendingPreview.counts.exams}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-text-muted">Sessions</div>
                  <div className="font-mono font-semibold text-white">
                    {pendingPreview.counts.studySessions}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white/5">
                  <div className="text-text-muted">Alerts</div>
                  <div className="font-mono font-semibold text-white">
                    {pendingPreview.counts.notifications}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleConfirmRestore('merge')}
                  className="min-h-[44px]"
                >
                  Merge with Existing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => void handleConfirmRestore('replace')}
                  className="min-h-[44px]"
                >
                  Replace All Data
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setPendingBackup(null);
                    setPendingPreview(null);
                  }}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Weekly Backup Reminder */}
        <div className="pt-2 border-t border-white/[0.08]">
          <Switch
            checked={weeklyBackupReminderEnabled}
            onChange={(val) => void handleToggleWeeklyReminder(val)}
            label="Weekly Backup Reminder"
            description="Receive a weekly local notification reminding you to export a backup."
          />
        </div>

        {import.meta.env.DEV && (
          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-text-secondary">
                Dev Performance Seeder
              </p>
              <p className="text-[11px] text-text-muted">
                Insert 1,000 realistic study sessions to benchmark mobile charts.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void seedRealisticSessions(1000)
                  .then((n) => setStatusMessage(`Seeded ${n} realistic study sessions.`))
                  .finally(() => setBusy(false));
              }}
            >
              Seed 1,000 Sessions
            </Button>
          </div>
        )}

        {/* Delete All Data (Double Confirmation) */}
        <div className="pt-3 border-t border-white/[0.08] space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-rose-300">
                Delete All Local Data
              </p>
              <p className="text-xs text-text-muted">
                Permanently erases your profile, subjects, exams, sessions, and alerts from
                this device.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {deleteStep > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeleteStep(0)}
                  className="min-h-[44px]"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => void handleDeleteAll()}
                leftIcon={<Trash2 className="w-4 h-4" />}
                className="min-h-[44px]"
              >
                {deleteStep === 0
                  ? 'Delete All Data'
                  : deleteStep === 1
                    ? 'Are you sure? Tap again'
                    : 'Confirm Permanent Wipe'}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
