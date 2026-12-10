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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-medium bg-surface-2 border border-line-strong text-ink"
      >
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-ink" aria-hidden="true" />
        <span>Submitting...</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-medium bg-data-skipped/15 border border-data-skipped/35 text-data-skipped"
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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-medium bg-data-correct/15 border border-data-correct/35 text-data-correct"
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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-medium bg-surface-2 border border-line text-ink-muted-aa"
      >
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-ink" aria-hidden="true" />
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
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-[11px] font-mono font-medium bg-surface-2 border border-line text-ink-secondary"
      >
        <HardDrive className="w-3 h-3 text-ink-muted-aa shrink-0" aria-hidden="true" />
        <span>Draft saved locally at {timeStr}</span>
        <Check className="w-3 h-3 text-data-correct shrink-0" aria-hidden="true" />
      </div>
    );
  }

  return null;
};
