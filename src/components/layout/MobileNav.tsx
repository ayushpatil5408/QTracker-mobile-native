import React from 'react';
import { NavLink } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS } from '@/lib/constants';
import { NavIcon } from './NavIcons';
import { cn } from '@/lib/utils';

export const MobileNav: React.FC = () => {
  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface-1/95 backdrop-blur-md border-t border-line px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] flex items-center justify-around"
    >
      {PRIMARY_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center min-w-[48px] min-h-[44px] py-1 px-1.5 rounded-control text-[10px] font-medium transition-colors duration-fast relative press',
              isActive
                ? 'text-ink font-semibold'
                : 'text-ink-muted-aa hover:text-ink-secondary'
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  className="signal-dot absolute top-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="relative mb-0.5 mt-1">
                <NavIcon name={item.iconName} className="w-5 h-5" />
                {item.badgeKey && (
                  <span
                    className="signal-dot absolute -top-0.5 -right-1"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="truncate max-w-[58px] text-center">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};
