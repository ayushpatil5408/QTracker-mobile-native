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
        'p-5 rounded-2xl clay-glass-card flex flex-col justify-between gap-3.5',
        'hover:border-primary/60 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group',
        className
      )}
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
          {label}
        </span>
        {icon && (
          <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] border border-white/15 flex items-center justify-center text-white group-hover:scale-110 transition-transform shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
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
