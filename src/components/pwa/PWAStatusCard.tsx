import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Badge } from '@/components/ui';
import { Smartphone, Download, CheckCircle2, ShieldCheck, RefreshCw } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export const PWAStatusCard: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isDismissed,
    promptInstall,
    resetDismissal,
  } = usePWAInstall();

  return (
    <Card variant="glass">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-2xs">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <CardTitle>Application Shell & Standalone Experience</CardTitle>
            <CardDescription>
              Progressive Web App (PWA) runtime configuration and installation
            </CardDescription>
          </div>
        </div>
        <Badge variant={isInstalled ? 'success' : 'outline'} size="sm">
          {isInstalled ? 'Standalone Cockpit' : 'Browser Mode'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-text-secondary">
          <div className="p-3.5 rounded-xl bg-surface-muted/30 backdrop-blur-sm border border-white/[0.06] space-y-1">
            <span className="font-semibold text-text-primary block">App Shell Precache</span>
            <p className="text-[11px] leading-relaxed text-text-muted">
              Static assets (HTML, CSS, JS bundles, branding icons) are precached for instantaneous startup.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-muted/30 backdrop-blur-sm border border-white/[0.06] space-y-1">
            <span className="font-semibold text-text-primary block">Security Boundary</span>
            <p className="text-[11px] leading-relaxed text-text-muted">
              Supabase endpoints and private academic data are strictly excluded from service worker caches.
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 text-text-muted text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Supabase PostgreSQL remains authoritative for all academic performance data</span>
          </div>

          <div className="flex items-center gap-2">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Installed as Standalone App</span>
              </span>
            ) : isInstallable ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void promptInstall()}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Install QTracker
              </Button>
            ) : isDismissed ? (
              <Button
                variant="outline"
                size="sm"
                onClick={resetDismissal}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Reset Install Prompt
              </Button>
            ) : (
              <span className="text-[11px] text-text-muted">
                Install prompt managed by browser environment
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
