import React, { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className,
  size = 'md',
}) => {
  const listRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [dotX, setDotX] = useState<number | null>(null);

  useLayoutEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    const listEl = listRef.current;
    if (!activeEl || !listEl) return;

    const updateIndicator = () => {
      if (activeEl.offsetWidth > 0) {
        setDotX(activeEl.offsetLeft + activeEl.offsetWidth / 2 - 2.5);
      }
    };

    updateIndicator();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateIndicator);
      observer.observe(listEl);
      observer.observe(activeEl);
      return () => observer.disconnect();
    }
    return undefined;
  }, [activeTab, tabs]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Navigation Tabs"
      className={cn(
        'relative inline-flex items-center gap-1 p-1 bg-surface-1 border border-line rounded-pill',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'tab-indicator pointer-events-none absolute bottom-1 left-0 w-[5px] h-[5px] rounded-full bg-signal transition-opacity duration-fast',
          dotX !== null ? 'opacity-100' : 'opacity-0'
        )}
        style={{
          transform: dotX !== null ? `translateX(${dotX}px)` : undefined,
        }}
      />
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`panel-${tab.id}`}
            id={`tab-${tab.id}`}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative inline-flex items-center justify-center gap-2 rounded-pill font-medium transition-colors duration-fast select-none cursor-pointer press',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
              size === 'sm' ? 'px-3 py-1.5 text-xs min-h-[34px]' : 'px-3.5 py-2 text-xs sm:text-sm min-h-[40px]',
              isActive
                ? 'bg-surface-2 text-ink border border-line-strong'
                : 'text-ink-muted-aa hover:text-ink hover:bg-surface-2/50 border border-transparent',
              tab.disabled && 'opacity-50 cursor-not-allowed'
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'font-mono text-[10px] px-1.5 py-0.5 rounded-pill font-semibold',
                  isActive ? 'bg-signal/15 text-signal-text' : 'bg-surface-2 text-ink-muted-aa'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
