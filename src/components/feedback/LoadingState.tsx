import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  message?: string;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading performance records...',
  className,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center p-12 text-center text-text-muted my-6 space-y-3',
        className
      )}
    >
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      <p className="text-xs sm:text-sm font-medium text-text-secondary">{message}</p>
    </div>
  );
};
