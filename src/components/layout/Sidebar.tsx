import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { PRIMARY_NAV_ITEMS, SECONDARY_NAV_ITEMS, ROUTES } from '@/lib/constants';
import { NavIcon } from './NavIcons';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Activity, LogOut } from 'lucide-react';

export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.DASHBOARD, { replace: true });
  };

  return (
    <aside
      aria-label="Desktop Navigation Instrument Panel"
      className="hidden md:flex flex-col md:w-[72px] lg:w-[220px] border-r border-line bg-surface-1 shrink-0 h-full sticky top-0 z-30 select-none"
    >
      {/* Brand Header */}
      <div className="p-3 lg:p-5 border-b border-line flex items-center justify-center lg:justify-start">
        <NavLink
          to="/dashboard"
          aria-label="QTracker Dashboard"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-control"
        >
          <span className="lg:hidden">
            <Logo size="sm" showWordmark={false} />
          </span>
          <span className="hidden lg:block">
            <Logo size="md" showWordmark={true} showTagline={true} />
          </span>
        </NavLink>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="flex-1 p-2 lg:p-3 flex flex-col overflow-y-auto" aria-label="Main navigation">
        <div className="space-y-1">
          <div className="hidden lg:block px-3 py-1 label-micro text-ink-muted-aa">
            Workspace
          </div>
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-center lg:justify-between gap-3 px-2.5 lg:px-3 py-2.5 min-h-[44px] rounded-control text-xs font-medium transition-colors duration-fast press',
                  isActive
                    ? 'bg-surface-2 text-ink font-semibold border border-line-strong'
                    : 'text-ink-muted-aa hover:text-ink hover:bg-surface-2/60 border border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-2.5 relative">
                    <NavIcon
                      name={item.iconName}
                      className={cn(
                        'w-4 h-4 shrink-0',
                        isActive ? 'text-ink' : 'text-ink-muted-aa group-hover:text-ink'
                      )}
                    />
                    <span className="hidden lg:inline">{item.label}</span>
                    {item.badgeKey && (
                      <span
                        className="lg:hidden absolute -top-1 -right-1 signal-dot"
                        title="Unread alerts"
                      />
                    )}
                  </div>
                  <div className="hidden lg:flex items-center gap-1.5">
                    {item.badgeKey && (
                      <span className="signal-dot" title="Unread alerts" />
                    )}
                    {isActive && !item.badgeKey && (
                      <span className="signal-dot" aria-hidden="true" />
                    )}
                  </div>
                </>
              )}
            </NavLink>
          ))}
        </div>

        {/* Pinned Bottom Preferences / Settings */}
        <div className="mt-auto space-y-1 pt-3 border-t border-line">
          <div className="hidden lg:block px-3 py-1 label-micro text-ink-muted-aa">
            Preferences
          </div>
          {SECONDARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-center lg:justify-between gap-2.5 px-2.5 lg:px-3 py-2.5 min-h-[44px] rounded-control text-xs font-medium transition-colors duration-fast press',
                  isActive
                    ? 'bg-surface-2 text-ink font-semibold border border-line-strong'
                    : 'text-ink-muted-aa hover:text-ink hover:bg-surface-2/60 border border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-2.5">
                    <NavIcon
                      name={item.iconName}
                      className={cn(
                        'w-4 h-4 shrink-0',
                        isActive ? 'text-ink' : 'text-ink-muted-aa group-hover:text-ink'
                      )}
                    />
                    <span className="hidden lg:inline">{item.label}</span>
                  </div>
                  {isActive && (
                    <span className="hidden lg:inline-block signal-dot" aria-hidden="true" />
                  )}
                </>
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="w-full group flex items-center justify-center lg:justify-start gap-2.5 px-2.5 lg:px-3 py-2.5 min-h-[44px] rounded-control text-xs font-medium text-ink-muted-aa hover:text-signal-text hover:bg-signal/10 transition-colors duration-fast text-left press"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Sign Out</span>
          </button>
        </div>
      </nav>

      {/* Cockpit Instrument Status Footer */}
      <div className="p-2.5 lg:p-3 border-t border-line bg-surface-1">
        <div className="p-2 rounded-control bg-surface-2 border border-line flex items-center justify-center lg:justify-between">
          <div className="flex items-center gap-2 text-[11px]">
            <Activity className="w-3.5 h-3.5 text-data-correct shrink-0" />
            <span className="hidden lg:inline text-ink-secondary font-medium">
              Cockpit Core
            </span>
          </div>
          <span className="hidden lg:inline font-mono text-[10px] text-ink-muted-aa font-medium">
            LOCAL
          </span>
        </div>
      </div>
    </aside>
  );
};
