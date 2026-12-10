import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  options?: SelectOption[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      helperText,
      errorMessage,
      options,
      children,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const helperId = selectId ? `${selectId}-helper` : undefined;
    const errorId = selectId ? `${selectId}-error` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block label-micro text-ink-muted-aa select-none"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            id={selectId}
            ref={ref}
            disabled={disabled}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? errorId : helperText ? helperId : undefined}
            className={cn(
              'w-full appearance-none bg-surface-2 border rounded-control text-base sm:text-sm pointer-coarse:text-base text-ink transition-colors duration-fast px-3.5 py-2.5 pr-9 min-h-[44px]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus:border-line-strong',
              'disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
              errorMessage
                ? 'border-signal focus:border-signal'
                : 'border-line hover:border-line-strong',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="bg-surface-2 text-ink"
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <div className="absolute right-3 flex items-center pointer-events-none text-ink-muted-aa">
            <ChevronDown className="w-4 h-4" />
          </div>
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

Select.displayName = 'Select';
