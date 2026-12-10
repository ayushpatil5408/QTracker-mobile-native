import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { className, label, helperText, errorMessage, id, disabled, rows = 3, ...props },
    ref
  ) => {
    const textareaId =
      id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const helperId = textareaId ? `${textareaId}-helper` : undefined;
    const errorId = textareaId ? `${textareaId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block label-micro text-ink-muted-aa select-none"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          rows={rows}
          disabled={disabled}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? errorId : helperText ? helperId : undefined}
          className={cn(
            'w-full bg-surface-2 border rounded-control text-base sm:text-sm pointer-coarse:text-base text-ink placeholder:text-ink-muted-aa/70 transition-colors duration-fast px-3.5 py-2.5',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus:border-line-strong',
            'disabled:opacity-50 disabled:cursor-not-allowed resize-y',
            errorMessage
              ? 'border-signal focus:border-signal'
              : 'border-line hover:border-line-strong',
            className
          )}
          {...props}
        />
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

Textarea.displayName = 'Textarea';
