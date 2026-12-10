import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  size = 'md',
  ...props
}) => {
  const variants = {
    default: 'bg-surface-2 text-ink-secondary border-line',
    primary: 'bg-signal/15 text-signal-text border-signal/35',
    success: 'bg-data-correct/15 text-data-correct border-data-correct/35',
    warning: 'bg-data-skipped/15 text-data-skipped border-data-skipped/35',
    danger: 'bg-signal/15 text-signal-text border-signal/35',
    info: 'bg-surface-2 text-ink border-line-strong',
    outline: 'bg-transparent text-ink-muted-aa border-line-strong',
  };

  const sizes = {
    sm: 'text-[10px] px-2.5 py-0.5 rounded-pill',
    md: 'text-xs px-3 py-1 rounded-pill',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-mono font-medium border uppercase tracking-wider select-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
