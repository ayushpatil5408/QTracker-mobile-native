import React from 'react';
import { cn } from '@/lib/utils';

export interface DividerProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical';
  label?: string;
}

export const Divider: React.FC<DividerProps> = ({
  orientation = 'horizontal',
  label,
  className,
  ...props
}) => {
  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cn('w-[1px] h-full bg-border self-stretch', className)}
        {...props}
      />
    );
  }

  if (label) {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        className={cn('flex items-center gap-3 my-4', className)}
        {...props}
      >
        <div className="flex-1 h-[1px] bg-border" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted select-none">
          {label}
        </span>
        <div className="flex-1 h-[1px] bg-border" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className={cn('w-full h-[1px] bg-border my-4', className)}
      {...props}
    />
  );
};
