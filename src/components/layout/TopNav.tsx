import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/context/AuthContext';
import { PlusCircle, Bell, User, LogOut, Settings } from 'lucide-react';
import { PWAInstallAction } from '@/components/pwa/PWAInstallAction';

export const TopNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  const getContextLabel = (path: string): string => {
    switch (path) {
      case ROUTES.DASHBOARD:
        return 'Academic Performance Cockpit';
      case ROUTES.LOG_SESSION:
        return 'Study Session Entry Workspace';
      case ROUTES.ANALYTICS:
        return 'Longitudinal Performance Analytics';
      case ROUTES.HISTORY:
        return 'Session Audit & Historical Logs';
      case ROUTES.INBOX:
        return 'Performance Alerts & System Notifications';
      case ROUTES.PROFILE:
        return 'Student Profile & Regional Preferences';
      case ROUTES.SETTINGS:
        return 'Alert Sensitivities & Thresholds';
      default:
        return 'Academic Workspace';
    }
  };

  const todayDateString = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const handleSignOut = async () => {
    await signOut();
    navigate(ROUTES.DASHBOARD, { replace: true });
  };

  const displayName =
    profile?.displayName || (user?.user_metadata?.display_name as string) || 'Aspirant';

  return (
    <header className="min-h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] border-b border-line bg-surface-1/95 backdrop-blur-md sticky top-0 z-20 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
      {/* Mobile Branding */}
      <div className="flex items-center gap-2 md:hidden">
        <Link to={ROUTES.DASHBOARD} className="flex items-center">
          <Logo size="sm" showWordmark={true} />
        </Link>
      </div>

      {/* Desktop Context & Date Context */}
      <div className="hidden md:flex items-center gap-3 text-xs">
        <span className="font-semibold text-ink tracking-tight">
          {getContextLabel(location.pathname)}
        </span>
        <span className="text-ink-muted-aa">/</span>
        <span className="font-mono text-ink-muted-aa uppercase">{todayDateString}</span>
      </div>

      {/* Action & Utility Controls */}
      <div className="flex items-center gap-1 sm:gap-2">
        <PWAInstallAction />

        {location.pathname !== ROUTES.LOG_SESSION && (
          <Link to={ROUTES.LOG_SESSION} className="hidden sm:inline-flex">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
              className="text-xs h-9 px-3"
            >
              <span>Log Session</span>
              <kbd className="hidden lg:inline-block ml-1.5 px-1 py-0.5 text-[10px] bg-black/30 rounded font-mono border border-white/20">
                ⌘L
              </kbd>
            </Button>
          </Link>
        )}

        <Link
          to={ROUTES.INBOX}
          aria-label="View notifications inbox"
          className="relative inline-flex items-center justify-center w-11 h-11 rounded-control text-ink-secondary hover:text-ink hover:bg-surface-2 transition-colors press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <Bell className="w-4 h-4" />
          <span className="signal-dot absolute top-2.5 right-2.5" aria-hidden="true" />
        </Link>

        <Link
          to={ROUTES.SETTINGS}
          aria-label="Settings"
          className="md:hidden relative inline-flex items-center justify-center w-11 h-11 rounded-control text-ink-secondary hover:text-ink hover:bg-surface-2 transition-colors press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <Settings className="w-4 h-4" />
        </Link>

        <Link
          to={ROUTES.PROFILE}
          aria-label="User profile"
          className="flex items-center gap-2 px-1.5 min-h-[44px] rounded-control hover:bg-surface-2 transition-colors press"
        >
          <div
            className="w-8 h-8 rounded-full bg-surface-2 border border-line-strong flex items-center justify-center text-ink-secondary"
            title={`Signed in as ${displayName}`}
          >
            <User className="w-4 h-4" />
          </div>
          <span className="hidden xl:inline text-xs font-medium text-ink-secondary max-w-[120px] truncate">
            {displayName}
          </span>
        </Link>

        <button
          type="button"
          onClick={handleSignOut}
          aria-label="Sign out of QTracker"
          className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-control text-ink-muted-aa hover:text-signal-text hover:bg-signal/10 transition-colors press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
