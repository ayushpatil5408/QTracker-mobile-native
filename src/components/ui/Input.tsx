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
            className="block text-xs font-medium text-text-secondary select-none"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftAddon && (
            <div className="absolute left-3 flex items-center pointer-events-none text-text-muted">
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
              'w-full bg-[#011425]/60 backdrop-blur-md border rounded-xl text-sm text-text-primary placeholder:text-text-muted/50 transition-all duration-standard px-3.5 py-2.5',
              'shadow-[inset_0_2px_4px_rgba(1,20,37,0.8),inset_0_1px_2px_rgba(0,0,0,0.5),0_1px_1px_rgba(255,255,255,0.06)]',
              'focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/80',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              leftAddon ? 'pl-9' : '',
              resolvedRightAddon ? 'pr-9' : '',
              errorMessage
                ? 'border-danger/80 focus:ring-danger/30 text-rose-200'
                : 'border-border/80 hover:border-[#5C7C89]/60 hover:bg-[#011425]/75',
              className
            )}
            {...props}
          />
          {resolvedRightAddon && (
            <div className="absolute right-3 flex items-center text-text-muted">
              {resolvedRightAddon}
            </div>
          )}
        </div>
        {errorMessage ? (
          <p id={errorId} className="text-xs text-danger font-medium">
            {errorMessage}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-text-muted">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

