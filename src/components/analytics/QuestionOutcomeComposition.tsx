import React from 'react';
import { cn } from '@/lib/utils';
import { CheckCircle2, XCircle, HelpCircle } from 'lucide-react';

export interface QuestionOutcomeCompositionProps {
  outcomes: {
    correct: number;
    wrong: number;
    skipped: number;
    total: number;
  };
  attempted: number;
  accuracy: number | null;
  className?: string;
}

export const QuestionOutcomeComposition: React.FC<QuestionOutcomeCompositionProps> = ({
  outcomes,
  attempted,
  accuracy,
  className,
}) => {
  const { correct, wrong, skipped, total } = outcomes;

  if (total === 0) {
    return (
      <div className="p-8 text-center text-xs text-text-muted space-y-2">
        <p className="font-medium text-text-secondary">No Question Outcomes Logged</p>
        <p className="text-[11px] leading-relaxed">
          Sessions recorded in this timeframe did not include question outcome statistics.
          Log sessions with question counts to visualize performance breakdown.
        </p>
      </div>
    );
  }

  const correctPct = total > 0 ? Number(((correct / total) * 100).toFixed(1)) : 0;
  const wrongPct = total > 0 ? Number(((wrong / total) * 100).toFixed(1)) : 0;
  const skippedPct = total > 0 ? Number(((skipped / total) * 100).toFixed(1)) : 0;

  return (
    <div className={cn('space-y-5 select-none', className)}>
      {/* Stacked Proportional Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-mono">
          <span className="text-ink-muted-aa">Total Outcomes: {total}</span>
          <span className="text-ink-secondary font-medium">
            Attempted: <span className="font-bold text-ink">{attempted}</span>
          </span>
        </div>

        <div className="h-4 w-full rounded-pill bg-surface-2 p-0.5 border border-line overflow-hidden flex gap-0.5">
          {correct > 0 && (
            <div
              style={{ width: `${correctPct}%` }}
              className="h-full bg-data-correct rounded-l-pill transition-opacity duration-standard"
              title={`Correct: ${correct} (${correctPct}%)`}
            />
          )}
          {wrong > 0 && (
            <div
              style={{ width: `${wrongPct}%` }}
              className="h-full bg-signal transition-opacity duration-standard"
              title={`Wrong: ${wrong} (${wrongPct}%)`}
            />
          )}
          {skipped > 0 && (
            <div
              style={{ width: `${skippedPct}%` }}
              className="h-full bg-ink-muted-aa transition-opacity duration-standard"
              title={`Skipped: ${skipped} (${skippedPct}%)`}
            />
          )}
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Correct */}
        <div className="p-3 rounded-control bg-surface-2 border border-line space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-data-correct">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Correct</span>
            </div>
            <span className="font-mono">{correctPct}%</span>
          </div>
          <div className="text-xl font-dot text-data-correct num">
            {correct}
          </div>
          <div className="text-[10px] text-ink-muted-aa">
            {accuracy !== null ? `${accuracy}% accuracy` : 'N/A'}
          </div>
        </div>

        {/* Wrong */}
        <div className="p-3 rounded-control bg-surface-2 border border-line space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-signal-text">
            <div className="flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" />
              <span>Wrong</span>
            </div>
            <span className="font-mono">{wrongPct}%</span>
          </div>
          <div className="text-xl font-bold font-mono text-rose-400">
            {wrong}
          </div>
          <div className="text-[10px] text-text-muted">
            {attempted > 0 ? `${((wrong / attempted) * 100).toFixed(1)}% error rate` : 'N/A'}
          </div>
        </div>

        {/* Skipped */}
        <div className="p-3 rounded-md bg-surface-elevated/80 border border-border space-y-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-text-secondary">
            <div className="flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-text-muted" />
              <span>Skipped</span>
            </div>
            <span className="font-mono">{skippedPct}%</span>
          </div>
          <div className="text-xl font-bold font-mono text-text-primary">
            {skipped}
          </div>
          <div className="text-[10px] text-text-muted">
            Non-attempts (excluded from accuracy)
          </div>
        </div>
      </div>
    </div>
  );
};
