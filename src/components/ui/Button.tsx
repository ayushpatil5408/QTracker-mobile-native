import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-control transition-colors duration-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer press';

    const variants = {
      primary:
        'bg-signal hover:bg-signal-hover active:bg-signal-active text-white font-semibold border border-signal',
      secondary:
        'bg-surface-2 text-ink hover:bg-surface-hover active:bg-surface-1 border border-line hover:border-line-strong',
      outline:
        'border border-line-strong bg-transparent text-ink hover:bg-surface-2 hover:border-white/30 active:bg-surface-1',
      ghost:
        'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-2 active:bg-surface-hover',
      danger:
        'bg-signal hover:bg-signal-hover active:bg-signal-active text-white font-semibold border border-signal',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 h-8 gap-1.5',
      md: 'text-sm px-4 py-2 h-11 gap-2',
      lg: 'text-base px-5 py-2.5 h-12 gap-2.5',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin text-current" />}
        {!isLoading && leftIcon && (
          <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && (
          <span className="inline-flex shrink-0">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  ariaLabel: string;
  icon: React.ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    { icon, ariaLabel, className, variant = 'ghost', size = 'md', disabled, ...props },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center rounded-control transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 disabled:pointer-events-none cursor-pointer press';

    const variants = {
      primary:
        'bg-signal text-white hover:bg-signal-hover active:bg-signal-active',
      secondary:
        'bg-surface-2 text-ink hover:bg-surface-hover active:bg-surface-1 border border-line',
      outline:
        'border border-line bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-2 hover:border-line-strong',
      ghost:
        'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-2',
      danger: 'bg-signal text-white hover:bg-signal-hover',
    };

    const sizes = {
      sm: 'w-8 h-8 text-xs',
      md: 'w-11 h-11 text-sm',
      lg: 'w-12 h-12 text-base',
    };

    return (
      <button
        ref={ref}
        aria-label={ariaLabel}
        disabled={disabled}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {icon}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
