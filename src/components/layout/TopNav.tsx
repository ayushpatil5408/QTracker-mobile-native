import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { Button, IconButton } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/context/AuthContext';
import { PlusCircle, Bell, User, LogOut } from 'lucide-react';
import { PWAInstallAction } from '@/components/pwa/PWAInstallAction';

export const TopNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  // Route context title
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
    navigate(ROUTES.AUTH_LOGIN, { replace: true });
  };

  const displayName = profile?.displayName || (user?.user_metadata?.display_name as string) || 'Aspirant';

  return (
    <header className="h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] border-b border-white/[0.08] bg-gradient-to-r from-[#1F4959]/30 via-[#011425]/80 to-[#1F4959]/20 backdrop-blur-2xl sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shadow-sm">
      {/* Mobile Branding — Simplified Aggressively */}
      <div className="flex items-center gap-2 md:hidden">
        <Link to={ROUTES.DASHBOARD} className="flex items-center">
          <Logo size="sm" showWordmark={true} />
        </Link>
      </div>

      {/* Desktop Context & Date Context */}
      <div className="hidden md:flex items-center gap-3 text-xs">
        <span className="font-semibold text-text-primary tracking-tight">
          {getContextLabel(location.pathname)}
        </span>
        <span className="text-[#5C7C89]/60">/</span>
        <span className="text-text-muted font-medium">{todayDateString}</span>
      </div>

      {/* Action & Utility Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <PWAInstallAction />

        {location.pathname !== ROUTES.LOG_SESSION && (
          <Link to={ROUTES.LOG_SESSION}>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
              className="text-xs h-8 px-3"
            >
              <span>Log Session</span>
              <kbd className="hidden lg:inline-block ml-1.5 px-1 py-0.2 text-[10px] bg-black/30 rounded font-mono border border-white/20">
                ⌘L
              </kbd>
            </Button>
          </Link>
        )}

        <Link to={ROUTES.INBOX} aria-label="Notifications inbox">
          <div className="relative">
            <IconButton
              icon={<Bell className="w-4 h-4" />}
              ariaLabel="View notifications inbox"
              size="sm"
              variant="outline"
              className="h-8 w-8 text-text-secondary hover:text-white"
            />
            {/* Unread notification pip */}
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
          </div>
        </Link>

        <Link
          to={ROUTES.PROFILE}
          aria-label="User profile"
          className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-white/[0.06] transition-colors"
        >
          <div
            className="w-7 h-7 rounded-full bg-gradient-to-b from-[#1F4959] to-[#011425] border border-white/15 flex items-center justify-center text-text-secondary hover:text-white hover:border-[#5C7C89] transition-all shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]"
            title={`Signed in as ${displayName}`}
          >
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="hidden xl:inline text-xs font-medium text-text-secondary max-w-[120px] truncate">
            {displayName}
          </span>
        </Link>

        <IconButton
          icon={<LogOut className="w-3.5 h-3.5" />}
          ariaLabel="Sign out of QTracker"
          size="sm"
          variant="ghost"
          onClick={handleSignOut}
          className="h-8 w-8 text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
        />
      </div>
    </header>
  );
};
