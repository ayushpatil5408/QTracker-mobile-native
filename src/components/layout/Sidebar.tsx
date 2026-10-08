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
    navigate(ROUTES.AUTH_LOGIN, { replace: true });
  };
  return (
    <aside
      aria-label="Desktop Navigation Instrument Panel"
      className="hidden md:flex flex-col w-64 border-r border-white/[0.08] bg-gradient-to-b from-[#1F4959]/35 via-[#011425]/90 to-[#011425] backdrop-blur-2xl shrink-0 h-screen sticky top-0 z-30 select-none shadow-2xl"
    >
      {/* Brand Header */}
      <div className="p-5 border-b border-white/[0.08]">
        <NavLink
          to="/dashboard"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
        >
          <Logo size="md" showWordmark={true} showTagline={true} />
        </NavLink>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 p-3 space-y-5 overflow-y-auto" aria-label="Main navigation">
        {/* Primary Workspace */}
        <div className="space-y-1">
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
            Workspace
          </div>
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all duration-fast',
                  isActive
                    ? 'bg-gradient-to-r from-[#5C7C89]/30 to-[#1F4959]/30 text-white font-semibold border-l-2 border-[#5C7C89] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_2px_8px_rgba(1,20,37,0.4)]'
                    : 'text-text-secondary hover:text-white hover:bg-white/[0.06]'
                )
              }
            >
              <div className="flex items-center gap-2.5">
                <NavIcon
                  name={item.iconName}
                  className="w-4 h-4 transition-transform duration-fast group-hover:scale-105"
                />
                <span>{item.label}</span>
              </div>
              {item.badgeKey && (
                <span
                  className="w-2 h-2 rounded-full bg-primary ring-2 ring-primary/30"
                  title="Unread alerts"
                />
              )}
            </NavLink>
          ))}
        </div>

        {/* Secondary Navigation */}
        <div className="space-y-1 pt-2 border-t border-white/[0.06]">
          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
            Preferences
          </div>
          {SECONDARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all duration-fast',
                  isActive
                    ? 'bg-gradient-to-r from-[#5C7C89]/30 to-[#1F4959]/30 text-white font-semibold border-l-2 border-[#5C7C89] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)]'
                    : 'text-text-secondary hover:text-white hover:bg-white/[0.06]'
                )
              }
            >
              <NavIcon
                name={item.iconName}
                className="w-4 h-4 transition-transform duration-fast group-hover:scale-105"
              />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full group flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-text-secondary hover:text-danger hover:bg-danger/10 transition-all duration-fast text-left"
          >
            <LogOut className="w-4 h-4 transition-transform duration-fast group-hover:scale-105" />
            <span>Sign Out</span>
          </button>
        </div>
      </nav>

      {/* Cockpit Instrument Status Footer */}
      <div className="p-3.5 border-t border-white/[0.06] bg-[#011425]/70">
        <div className="p-2.5 rounded-xl bg-gradient-to-r from-[#1F4959]/40 to-[#011425]/60 border border-white/[0.08] flex items-center justify-between shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]">
          <div className="flex items-center gap-2 text-[11px]">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-text-secondary font-medium">Cockpit Core</span>
          </div>
          <span className="font-mono text-[10px] text-text-muted font-medium">
            v0.1.0
          </span>
        </div>
      </div>
    </aside>
  );
};
