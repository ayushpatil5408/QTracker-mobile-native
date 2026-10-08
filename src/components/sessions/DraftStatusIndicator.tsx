import React from 'react';
import { WifiOff, HardDrive, Check, Loader2 } from 'lucide-react';

interface DraftStatusIndicatorProps {
  isOnline: boolean;
  isSaving: boolean;
  isSyncing?: boolean;
  hasPendingSubmission?: boolean;
  lastSavedAt: string | null;
  hasActiveDraft: boolean;
}

export const DraftStatusIndicator: React.FC<DraftStatusIndicatorProps> = ({
  isOnline,
  isSaving,
  isSyncing = false,
  hasPendingSubmission = false,
  lastSavedAt,
  hasActiveDraft,
}) => {
  if (isSyncing) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-primary/10 border border-primary/30 text-primary"
      >
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
        <span>Submitting...</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/10 border border-amber-500/30 text-amber-400"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {hasPendingSubmission
            ? 'Offline — session will remain safely stored on this device'
            : 'Offline — changes saved locally'}
        </span>
      </div>
    );
  }

  if (hasPendingSubmission) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
      >
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Ready to submit</span>
      </div>
    );
  }

  if (isSaving) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-surface-elevated/70 border border-border text-text-muted"
      >
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
        <span>Saving draft...</span>
      </div>
    );
  }

  if (hasActiveDraft && lastSavedAt) {
    const timeStr = new Date(lastSavedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-surface-elevated/50 border border-border/60 text-text-secondary"
      >
        <HardDrive className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
        <span>Draft saved locally at {timeStr}</span>
        <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
      </div>
    );
  }

  return null;
};
