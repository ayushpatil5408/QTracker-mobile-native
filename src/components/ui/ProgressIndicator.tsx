import React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressIndicatorProps {
  value: number; // 0 to 100
  max?: number;
  label?: string;
  showValueLabel?: boolean;
  variant?: 'primary' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({
  value,
  max = 100,
  label,
  showValueLabel = false,
  variant = 'primary',
  size = 'md',
  className,
}) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const variants = {
    primary: 'bg-primary',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
  };

  const sizes = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  };

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {(label || showValueLabel) && (
        <div className="flex items-center justify-between text-xs">
          {label && <span className="font-medium text-text-secondary">{label}</span>}
          {showValueLabel && (
            <span className="font-semibold tabular-nums text-text-primary">
              {percentage.toFixed(0)}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label || 'Progress'}
        className={cn(
          'w-full bg-surface-elevated rounded-full overflow-hidden border border-border-subtle/50',
          sizes[size]
        )}
      >
        <div
          className={cn(
            'h-full rounded-full transition-opacity duration-slow ease-out',
            variants[variant]
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
