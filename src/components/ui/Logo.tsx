import React from 'react';
import { cn } from '@/lib/utils';

export interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  className,
}) => {
  const iconSizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-10 h-10',
  };

  const textSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
  };

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      {/* Precision Trajectory Q Mark */}
      <div
        className={cn(
          'relative rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] border border-white/15 flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)] group-hover:border-primary/50 transition-colors duration-fast',
          iconSizes[size]
        )}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full p-1.5"
          aria-hidden="true"
        >
          {/* Main outer ring */}
          <circle
            cx="15"
            cy="15"
            r="10"
            stroke="currentColor"
            strokeWidth="2.2"
            className="text-text-secondary"
            strokeDasharray="50 12"
          />
          {/* Central target focal pip */}
          <circle cx="15" cy="15" r="2.5" fill="#5C7C89" />
          {/* Angular tracking trajectory ray (forming the Q leg) */}
          <path
            d="M17 17L25 25"
            stroke="#5C7C89"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Trajectory focal crosshair tick */}
          <path
            d="M15 5V9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="text-text-muted"
          />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'font-bold tracking-tight text-text-primary leading-none',
                textSizes[size]
              )}
            >
              QTracker
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          </div>
          {showTagline && (
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted mt-0.5">
              Academic Intelligence
            </span>
          )}
        </div>
      )}
    </div>
  );
};
