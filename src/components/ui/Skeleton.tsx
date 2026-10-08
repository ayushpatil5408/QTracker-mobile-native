import React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'rectangular' | 'circular' | 'text';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = 'rectangular',
  width,
  height,
  style,
  ...props
}) => {
  const variants = {
    rectangular: 'rounded-md',
    circular: 'rounded-full',
    text: 'rounded h-4 w-full',
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading..."
      className={cn(
        'animate-pulse bg-surface-elevated/70 border border-border-subtle/30',
        variants[variant],
        className
      )}
      style={{
        width,
        height,
        ...style,
      }}
      {...props}
    />
  );
};

export const KpiSkeleton: React.FC = () => {
  return (
    <div className="p-5 rounded-lg bg-surface border border-border space-y-3">
      <div className="flex justify-between items-center">
        <Skeleton variant="text" className="w-24 h-3" />
        <Skeleton variant="circular" className="w-7 h-7" />
      </div>
      <Skeleton variant="text" className="w-28 h-8" />
      <Skeleton variant="text" className="w-36 h-3" />
      <div className="pt-2 border-t border-border-subtle/50">
        <Skeleton variant="text" className="w-20 h-2.5" />
      </div>
    </div>
  );
};

export const ChartSkeleton: React.FC<{ height?: string }> = ({ height = 'h-64' }) => {
  return (
    <div
      className={cn(
        'w-full rounded-lg bg-surface-muted/30 border border-border/70 p-6 flex flex-col justify-between',
        height
      )}
    >
      <div className="flex justify-between items-center">
        <Skeleton variant="text" className="w-32 h-4" />
        <Skeleton variant="text" className="w-24 h-6" />
      </div>
      <div className="space-y-4 my-auto">
        <div className="flex items-end gap-3 h-32 px-4">
          <Skeleton variant="rectangular" className="flex-1 h-16" />
          <Skeleton variant="rectangular" className="flex-1 h-24" />
          <Skeleton variant="rectangular" className="flex-1 h-12" />
          <Skeleton variant="rectangular" className="flex-1 h-28" />
          <Skeleton variant="rectangular" className="flex-1 h-20" />
          <Skeleton variant="rectangular" className="flex-1 h-32" />
        </div>
      </div>
      <div className="flex justify-between text-xs pt-3 border-t border-border-subtle/60">
        <Skeleton variant="text" className="w-16 h-3" />
        <Skeleton variant="text" className="w-16 h-3" />
        <Skeleton variant="text" className="w-16 h-3" />
        <Skeleton variant="text" className="w-16 h-3" />
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  return (
    <div className="w-full space-y-2">
      <div className="h-9 px-4 rounded bg-surface-elevated/40 flex items-center justify-between">
        <Skeleton variant="text" className="w-20 h-3" />
        <Skeleton variant="text" className="w-24 h-3" />
        <Skeleton variant="text" className="w-16 h-3" />
        <Skeleton variant="text" className="w-12 h-3" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 px-4 rounded bg-surface/50 border border-border-subtle/50 flex items-center justify-between"
        >
          <Skeleton variant="text" className="w-24 h-3.5" />
          <Skeleton variant="text" className="w-28 h-3.5" />
          <Skeleton variant="text" className="w-16 h-3.5" />
          <Skeleton variant="text" className="w-10 h-3.5" />
        </div>
      ))}
    </div>
  );
};
