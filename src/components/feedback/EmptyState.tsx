import React from 'react';
import { cn } from '@/lib/utils';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  secondaryAction,
  className,
  compact = false,
}) => {
  return (
    <div
      role="region"
      aria-label={title}
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-lg max-w-sm mx-auto',
        compact
          ? 'p-4 sm:p-6 my-2'
          : 'p-6 sm:p-8 my-4 border border-border-subtle/80 bg-surface/30',
        className
      )}
    >
      <div className="w-10 h-10 rounded-lg bg-surface-elevated/70 border border-border flex items-center justify-center text-text-muted mb-3.5 shrink-0 shadow-xs">
        {icon || <Inbox className="w-5 h-5 stroke-[1.5]" />}
      </div>
      <h3 className="text-sm font-semibold text-text-primary tracking-tight">{title}</h3>
      <p className="text-xs text-text-secondary mt-1 leading-relaxed max-w-xs">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};
