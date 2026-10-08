import React from 'react';
import { Button } from '@/components/ui';
import { CloudUpload, RefreshCw, Trash2, ArrowUpRight, WifiOff, Loader2 } from 'lucide-react';
import type { StudySessionDraft } from '@/types/draft';
import { formatDuration } from '@/lib/formatters';

interface PendingSubmissionBannerProps {
  submission: StudySessionDraft;
  subjectName?: string;
  isOnline: boolean;
  isSyncing: boolean;
  onRetry: () => void;
  onResume: () => void;
  onDiscard: () => void;
  isDiscarding?: boolean;
}

export const PendingSubmissionBanner: React.FC<PendingSubmissionBannerProps> = ({
  submission,
  subjectName,
  isOnline,
  isSyncing,
  onRetry,
  onResume,
  onDiscard,
  isDiscarding = false,
}) => {
  const formattedTime = new Date(submission.updatedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const formattedDate = new Date(submission.updatedAt).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });

  return (
    <div
      role="region"
      aria-label="Pending submission recovery"
      className="p-4 rounded-lg bg-surface-elevated/95 border border-primary/50 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-standard"
    >
      <div className="flex items-start sm:items-center gap-3">
        <div className="p-2.5 rounded-md bg-primary/15 text-primary border border-primary/30 shrink-0">
          <CloudUpload className="w-4 h-4" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-text-primary">
              Pending Session Submission
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono tabular-nums">
              {formattedDate}, {formattedTime}
            </span>
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium">
                <WifiOff className="w-2.5 h-2.5" />
                Offline — saved on device
              </span>
            ) : isSyncing ? (
              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30 text-primary font-medium">
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                Submitting...
              </span>
            ) : (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-medium">
                Ready to submit
              </span>
            )}
          </div>
          <p className="text-[11px] text-text-muted leading-relaxed">
            {subjectName ? `Subject: ${subjectName}` : 'Study Session'} •{' '}
            {formatDuration(submission.durationMinutes || 60)}
            {submission.targetQuestions != null ? ` • ${submission.targetQuestions} target Qs` : ''}
            {submission.notes ? ' • with notes' : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDiscard}
          isLoading={isDiscarding}
          leftIcon={<Trash2 className="w-3.5 h-3.5 text-danger" />}
          className="text-xs text-text-muted hover:text-danger hover:bg-danger/10"
        >
          Discard
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResume}
          leftIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
          className="text-xs"
        >
          Resume
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={onRetry}
          isLoading={isSyncing}
          disabled={!isOnline || isSyncing}
          leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />}
          className="text-xs font-semibold"
        >
          {isSyncing ? 'Submitting...' : 'Retry submission'}
        </Button>
      </div>
    </div>
  );
};
