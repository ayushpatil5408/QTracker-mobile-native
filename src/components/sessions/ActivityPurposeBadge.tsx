import React from 'react';
import type { ActivityPurpose } from '@/types';
import { cn } from '@/lib/utils';
import { getPurposeOption } from './activityPurposeOptions';

export interface ActivityPurposeBadgeProps {
  purpose: ActivityPurpose;
  customLabel?: string | null;
  minutes?: number;
  compact?: boolean;
  className?: string;
}

export const ActivityPurposeBadge: React.FC<ActivityPurposeBadgeProps> = ({
  purpose,
  customLabel,
  minutes,
  compact = false,
  className,
}) => {
  const option = getPurposeOption(purpose);
  const text =
    purpose === 'custom' && customLabel?.trim()
      ? customLabel.trim()
      : compact
        ? option.shortLabel
        : option.label;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-pill bg-surface-2 border border-line text-[11px] font-medium text-ink-secondary',
        className
      )}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: option.cssVar }}
      />
      <span className="truncate max-w-[120px]">{text}</span>
      {minutes !== undefined && (
        <span className="font-mono text-[10px] text-ink-muted-aa">{minutes}m</span>
      )}
    </span>
  );
};
