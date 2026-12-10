import React, { forwardRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
  showPasswordToggle?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      helperText,
      errorMessage,
      leftAddon,
      rightAddon,
      showPasswordToggle,
      id,
      disabled,
      type,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const helperId = inputId ? `${inputId}-helper` : undefined;
    const errorId = inputId ? `${inputId}-error` : undefined;

    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const isPasswordField = type === 'password';
    const effectiveType = isPasswordField && showPasswordToggle
      ? (isPasswordVisible ? 'text' : 'password')
      : type;

    const resolvedRightAddon = rightAddon ?? (
      isPasswordField && showPasswordToggle ? (
        <button
          type="button"
          onClick={() => setIsPasswordVisible((prev) => !prev)}
          disabled={disabled}
          className="text-text-muted hover:text-text-primary focus:outline-none focus:text-text-primary p-0.5 rounded transition-colors disabled:opacity-50"
          aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {isPasswordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      ) : null
    );

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block label-micro text-ink-muted-aa select-none"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftAddon && (
            <div className="absolute left-3 flex items-center pointer-events-none text-ink-muted-aa">
              {leftAddon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            type={effectiveType}
            disabled={disabled}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? errorId : helperText ? helperId : undefined}
            className={cn(
              'w-full bg-surface-2 border rounded-control text-base sm:text-sm pointer-coarse:text-base text-ink placeholder:text-ink-muted-aa/70 transition-colors duration-fast px-3.5 py-2.5 min-h-[44px]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus:border-line-strong',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              leftAddon ? 'pl-9' : '',
              resolvedRightAddon ? 'pr-9' : '',
              errorMessage
                ? 'border-signal focus:border-signal text-ink'
                : 'border-line hover:border-line-strong',
              className
            )}
            {...props}
          />
          {resolvedRightAddon && (
            <div className="absolute right-3 flex items-center text-ink-muted-aa">
              {resolvedRightAddon}
            </div>
          )}
        </div>
        {errorMessage ? (
          <p id={errorId} className="text-xs text-signal-text font-medium">
            {errorMessage}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-ink-muted-aa">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

