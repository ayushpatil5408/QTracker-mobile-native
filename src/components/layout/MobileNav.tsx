import React from 'react';
import { NavLink } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS } from '@/lib/constants';
import { NavIcon } from './NavIcons';
import { cn } from '@/lib/utils';

export const MobileNav: React.FC = () => {
  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-[#011425] via-[#011425]/95 to-[#1F4959]/40 backdrop-blur-2xl border-t border-white/[0.08] px-2 py-1.5 flex items-center justify-around safe-area-inset-bottom shadow-2xl"
    >
      {PRIMARY_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center min-w-[56px] min-h-[48px] py-1 px-1.5 rounded-xl text-[10px] font-medium transition-colors duration-fast relative',
              isActive
                ? 'text-white font-semibold'
                : 'text-text-muted hover:text-text-secondary active:text-text-primary'
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span className="absolute -top-1 w-6 h-1 rounded-full bg-primary shadow-[0_0_8px_rgba(92,124,137,0.6)]" />
              )}
              <div className="relative mb-0.5">
                <NavIcon name={item.iconName} className="w-5 h-5" />
                {item.badgeKey && (
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </div>
              <span className="truncate max-w-[60px] text-center">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};
