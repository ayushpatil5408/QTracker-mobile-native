import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'default',
  size = 'md',
  ...props
}) => {
  const variants = {
    default: 'bg-white/[0.06] text-slate-200 border-white/[0.1] shadow-xs',
    primary:
      'bg-[#5C7C89]/25 text-white border-[#5C7C89]/40 shadow-[0_2px_8px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)]',
    success:
      'bg-emerald-500/20 text-emerald-300 border-emerald-500/35 shadow-[0_2px_8px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.15)]',
    warning:
      'bg-amber-500/20 text-amber-300 border-amber-500/35 shadow-[0_2px_8px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.15)]',
    danger:
      'bg-rose-500/20 text-rose-300 border-rose-500/35 shadow-[0_2px_8px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.15)]',
    info: 'bg-[#1F4959]/50 text-white border-[#5C7C89]/40 shadow-[0_2px_8px_rgba(1,20,37,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)]',
    outline: 'bg-transparent text-text-secondary border-white/[0.15]',
  };

  const sizes = {
    sm: 'text-[10px] px-2.5 py-0.5 rounded-full',
    md: 'text-xs px-3 py-1 rounded-full',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-semibold border backdrop-blur-md uppercase tracking-wider select-none shadow-xs',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
