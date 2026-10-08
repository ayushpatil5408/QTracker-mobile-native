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
        'p-5 rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/[0.08] flex flex-col justify-between gap-3.5 shadow-sm',
        'hover:border-primary/40 hover:shadow-glow hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group',
        className
      )}
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
          {label}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform shadow-xs">
            {icon}
          </div>
        )}
      </div>

      <div className="space-y-1">
        <div
          className={cn(
            'font-numeric text-3xl sm:text-4xl font-extrabold tracking-tight text-white tabular-nums',
            isEmpty && 'text-text-muted/60'
          )}
        >
          {value}
        </div>
        {subValue && (
          <p className="text-xs text-text-secondary leading-tight">{subValue}</p>
        )}
      </div>

      {trend ? (
        <div className="pt-2.5 border-t border-white/[0.06] flex items-center gap-1.5 text-xs">
          {trend.direction === 'up' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold text-[11px] backdrop-blur-md">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
          {trend.direction === 'down' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold text-[11px] backdrop-blur-md">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
          {trend.direction === 'neutral' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-500/15 border border-slate-500/30 text-slate-300 font-semibold text-[11px] backdrop-blur-md">
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{trend.label}</span>
            </span>
          )}
        </div>
      ) : (
        <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-text-muted/60">
          Awaiting session records
        </div>
      )}
    </div>
  );
};
