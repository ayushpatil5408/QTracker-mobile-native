import React from 'react';
import { Button } from '@/components/ui';
import { Clock, Trash2, ArrowUpRight } from 'lucide-react';
import type { StudySessionDraft } from '@/types/draft';
import { formatDuration } from '@/lib/formatters';

interface DraftRecoveryBannerProps {
  draft: StudySessionDraft;
  subjectName?: string;
  onResume: () => void;
  onDiscard: () => void;
  isDiscarding?: boolean;
}

export const DraftRecoveryBanner: React.FC<DraftRecoveryBannerProps> = ({
  draft,
  subjectName,
  onResume,
  onDiscard,
  isDiscarding = false,
}) => {
  const formattedTime = new Date(draft.updatedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const formattedDate = new Date(draft.updatedAt).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });

  return (
    <div
      role="region"
      aria-label="Unfinished draft recovery"
      className="p-4 rounded-lg bg-surface-elevated/90 border border-primary/40 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-standard"
    >
      <div className="flex items-start sm:items-center gap-3">
        <div className="p-2 rounded-md bg-primary/10 text-primary border border-primary/20 shrink-0">
          <Clock className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-primary">
              Unfinished Draft Found
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono tabular-nums">
              {formattedDate}, {formattedTime}
            </span>
          </div>
          <p className="text-[11px] text-text-muted leading-relaxed">
            {subjectName ? `Subject: ${subjectName}` : 'Study Session'} •{' '}
            {formatDuration(draft.durationMinutes || 60)}
            {draft.targetQuestions != null ? ` • ${draft.targetQuestions} target Qs` : ''}
            {draft.notes ? ' • with notes' : ''}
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
          variant="primary"
          size="sm"
          onClick={onResume}
          leftIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
          className="text-xs font-medium"
        >
          Resume Draft
        </Button>
      </div>
    </div>
  );
};
