import React from 'react';
import { Logo } from '@/components/ui/Logo';
import { Loader2 } from 'lucide-react';

export const AuthLoadingScreen: React.FC = () => {
  return (
    <div
      className="min-h-screen bg-background flex flex-col items-center justify-center p-4 selection:bg-primary/20 selection:text-primary"
      role="status"
      aria-live="polite"
      aria-label="Resolving student authentication state"
    >
      <div className="flex flex-col items-center space-y-4 max-w-sm text-center animate-in fade-in duration-standard">
        <Logo size="lg" showWordmark={true} />
        <div className="flex items-center gap-2 text-xs text-text-muted mt-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span className="font-medium tracking-tight">Verifying academic session...</span>
        </div>
      </div>
    </div>
  );
};
