import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 space-y-5 page-enter">
      <div className="w-16 h-16 rounded-panel bg-surface-2 border border-line-strong flex items-center justify-center text-ink-muted-aa relative">
        <FileQuestion className="w-7 h-7" />
        <span className="signal-dot absolute top-2.5 right-2.5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 max-w-sm">
        <div className="font-dot text-3xl text-ink num">404</div>
        <h1 className="text-xl font-bold text-ink tracking-tight">
          Page Not Found
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted-aa leading-relaxed">
          The requested route is not recognized in the QTracker workspace navigation.
        </p>
      </div>
      <div className="pt-1">
        <Link to={ROUTES.DASHBOARD}>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
};
