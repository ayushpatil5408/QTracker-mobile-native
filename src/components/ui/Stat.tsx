import React from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface StatProps {
  label: string;
  value: React.ReactNode;
  subValue?: string;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    label: string;
  };
  icon?: React.ReactNode;
  className?: string;
  isEmpty?: boolean;
}

export const Stat: React.FC<StatProps> = ({
  label,
  value,
  subValue,
  trend,
  icon,
  className,
  isEmpty = false,
}) => {
  return (
    <div
      className={cn(
        'p-5 rounded-card surface-card surface-interactive flex flex-col justify-between gap-3.5 relative overflow-hidden group',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="label-micro text-ink-muted-aa">
          {label}
        </span>
        {icon && (
          <div className="w-9 h-9 rounded-control bg-surface-2 border border-line flex items-center justify-center text-ink-secondary">
            {icon}
          </div>
        )}
      </div>

      <div className="space-y-1 min-w-0">
        <div
          title={
            typeof value === 'string' || typeof value === 'number'
              ? String(value)
              : undefined
          }
          className={cn(
            'font-dot text-[clamp(1.375rem,2.4vw,2rem)] leading-tight tracking-tight text-ink num truncate',
            isEmpty && 'text-ink-muted-aa'
          )}
        >
          {value}
        </div>
        {subValue && (
          <p
            title={subValue}
            className="text-xs text-ink-muted-aa leading-tight truncate"
          >
            {subValue}
          </p>
        )}
      </div>

      {trend ? (
        <div className="pt-2.5 border-t border-line flex items-center gap-1.5 text-xs">
          {trend.direction === 'up' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-data-correct/15 border border-data-correct/30 text-data-correct font-mono font-semibold text-[11px]">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
          {trend.direction === 'down' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-signal/15 border border-signal/35 text-signal-text font-mono font-semibold text-[11px]">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
          {trend.direction === 'neutral' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill bg-surface-2 border border-line text-ink-muted-aa font-mono font-semibold text-[11px]">
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
        </div>
      ) : (
        <div className="pt-2.5 border-t border-line text-[11px] font-mono text-ink-muted-aa">
          Awaiting session records
        </div>
      )}
    </div>
  );
};
