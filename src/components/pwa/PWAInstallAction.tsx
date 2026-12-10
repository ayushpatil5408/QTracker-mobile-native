import React from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

interface PWAInstallActionProps {
  className?: string;
}

export const PWAInstallAction: React.FC<PWAInstallActionProps> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isDismissed, promptInstall, dismissInstall } =
    usePWAInstall();

  // Hide if not installable, already installed, or previously dismissed by user
  if (!isInstallable || isInstalled || isDismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install application"
      className={`flex items-center gap-1.5 px-2 py-1 bg-surface-elevated/80 border border-border/80 rounded-md text-xs shadow-sm transition-colors duration-fast ${className}`}
    >
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="flex items-center gap-1.5 text-text-secondary hover:text-primary active:text-primary font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded px-1 py-0.5 transition-colors"
        aria-label="Install QTracker as standalone app"
      >
        <Download className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Install Cockpit</span>
        <span className="sm:hidden">Install</span>
      </button>

      <span className="text-border-strong select-none" aria-hidden="true">
        |
      </span>

      <button
        type="button"
        onClick={dismissInstall}
        className="text-text-muted hover:text-text-secondary active:text-text-primary p-0.5 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-colors"
        aria-label="Dismiss install suggestion"
        title="Dismiss install suggestion"
      >
        <X className="w-3 h-3" aria-hidden="true" />
      </button>
    </div>
  );
};
