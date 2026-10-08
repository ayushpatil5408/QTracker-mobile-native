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
      'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer active:scale-[0.98] motion-reduce:active:scale-100';

    const variants = {
      primary:
        'clay-button text-white font-semibold',
      secondary:
        'bg-surface-elevated/80 backdrop-blur-md text-text-primary hover:bg-[#5C7C89]/25 active:bg-surface border border-white/10 shadow-[0_4px_12px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.15)] hover:border-primary/50',
      outline:
        'border border-border/80 bg-surface/30 backdrop-blur-md text-text-primary hover:bg-surface hover:border-primary/60 active:bg-surface-subtle shadow-xs',
      ghost:
        'bg-transparent text-text-secondary hover:text-white hover:bg-white/5 active:bg-white/10',
      danger:
        'bg-gradient-to-b from-rose-500 to-rose-700 text-white font-semibold hover:from-rose-400 hover:to-rose-600 active:from-rose-600 active:to-rose-800 shadow-[0_8px_16px_-4px_rgba(244,63,94,0.35),inset_0_1px_1px_rgba(255,255,255,0.25)]',
    };

    const sizes = {
      sm: 'text-xs px-2.5 py-1.5 h-8 gap-1.5',
      md: 'text-sm px-3.5 py-2 h-9 gap-2',
      lg: 'text-base px-4.5 py-2.5 h-11 gap-2.5',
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
      'inline-flex items-center justify-center rounded-md transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] motion-reduce:active:scale-100';

    const variants = {
      primary:
        'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active',
      secondary:
        'bg-surface-elevated text-text-primary hover:bg-surface-subtle active:bg-surface border border-border-subtle',
      outline:
        'border border-border bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface hover:border-border-strong',
      ghost:
        'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface',
      danger: 'bg-danger text-danger-foreground hover:bg-red-600',
    };

    const sizes = {
      sm: 'w-8 h-8 text-xs',
      md: 'w-9 h-9 text-sm',
      lg: 'w-11 h-11 text-base',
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
