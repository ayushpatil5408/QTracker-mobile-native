import React from 'react';
import type { PeriodComparison } from '@/types';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PeriodComparisonBadgeProps {
  comparison: PeriodComparison;
  metric: 'accuracy' | 'studyTime' | 'questions' | 'sessions' | 'activeDays';
  className?: string;
  compact?: boolean;
}

export const PeriodComparisonBadge: React.FC<PeriodComparisonBadgeProps> = ({
  comparison,
  metric,
  className,
  compact = false,
}) => {
  if (!comparison.hasComparison) {
    return (
      <span className={cn('text-[11px] text-text-muted font-normal', className)}>
        No prior comparison
      </span>
    );
  }

  let value: number | null = null;
  let formattedText = '';
  let isPositive = false;
  let isNeutral = false;

  switch (metric) {
    case 'accuracy': {
      value = comparison.accuracyChangePp;
      if (value === null) {
        return (
          <span className={cn('text-[11px] text-text-muted font-normal', className)}>
            No prior accuracy
          </span>
        );
      }
      isPositive = value > 0;
      isNeutral = value === 0;
      formattedText = `${value > 0 ? '+' : ''}${value} pp`;
      break;
    }
    case 'studyTime': {
      value = comparison.studyTimeChangePercent;
      if (value === null) {
        return (
          <span className={cn('text-[11px] text-text-muted font-normal', className)}>
            No prior study time
          </span>
        );
      }
      isPositive = value > 0;
      isNeutral = value === 0;
      formattedText = `${value > 0 ? '+' : ''}${value}%`;
      break;
    }
    case 'questions': {
      value = comparison.questionsChangePercent;
      if (value === null) {
        return (
          <span className={cn('text-[11px] text-text-muted font-normal', className)}>
            No prior attempts
          </span>
        );
      }
      isPositive = value > 0;
      isNeutral = value === 0;
      formattedText = `${value > 0 ? '+' : ''}${value}%`;
      break;
    }
    case 'sessions': {
      value = comparison.sessionCountChange;
      if (value === null) return null;
      isPositive = value > 0;
      isNeutral = value === 0;
      formattedText = `${value > 0 ? '+' : ''}${value} sessions`;
      break;
    }
    case 'activeDays': {
      value = comparison.activeDaysChange;
      if (value === null) return null;
      isPositive = value > 0;
      isNeutral = value === 0;
      formattedText = `${value > 0 ? '+' : ''}${value} days`;
      break;
    }
  }

  const textColor = isNeutral
    ? 'text-ink-muted-aa'
    : isPositive
    ? 'text-data-correct'
    : 'text-signal-text';

  const bgColor = isNeutral
    ? 'bg-surface-2 border-line'
    : isPositive
    ? 'bg-data-correct/10 border-data-correct/30'
    : 'bg-signal/15 border-signal/35';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill text-[11px] font-mono font-semibold border transition-colors',
        bgColor,
        textColor,
        className
      )}
      title={`${formattedText} compared to immediately preceding equivalent period`}
    >
      {isNeutral ? (
        <Minus className="w-3 h-3 shrink-0" />
      ) : isPositive ? (
        <TrendingUp className="w-3 h-3 shrink-0" />
      ) : (
        <TrendingDown className="w-3 h-3 shrink-0" />
      )}
      <span className="tracking-tight">{formattedText}</span>
      {!compact && (
        <span className="text-[10px] text-text-muted font-sans ml-0.5 font-normal">vs prior</span>
      )}
    </div>
  );
};
